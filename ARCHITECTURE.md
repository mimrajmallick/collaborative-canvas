# Collaborative Canvas Architecture

## Overview

This document describes the technical architecture of the Collaborative Canvas application, a real-time drawing platform that enables multiple users to draw simultaneously on a shared canvas.

## System Architecture

### High-Level Components

```
┌─────────────────┐    WebSocket    ┌─────────────────┐
│                 │ ◄──────────────► │                 │
│   Client A      │                 │   Node.js       │
│   (Browser)     │    WebSocket    │   Server        │
└─────────────────┘ ◄──────────────► │   (Authoritative│
                                     │    State)       │
┌─────────────────┐    WebSocket    └─────────────────┘
│                 │ ◄──────────────►        │
│   Client B      │                      Rooms
│   (Browser)     │    WebSocket         & State
└─────────────────┘ ◄──────────────►        │
                                     ┌─────────────────┐
                                     │   Client C      │
                                     │   (Browser)     │
                                     └─────────────────┘
```

## Data Flow

### Drawing Event Lifecycle

1. **User Interaction**
   - User presses mouse/touch on canvas
   - CanvasManager captures coordinates
   - Begins path on local canvas context

2. **Real-time Drawing**
   - Mouse/touch move events captured
   - Points added to current stroke path
   - Local canvas renders stroke immediately
   - Events throttled to ~60fps

3. **WebSocket Transmission**
   - Stroke data serialized: `{ tool, color, width, points[] }`
   - Sent to server via WebSocket
   - Server validates and stores operation

4. **Server Processing**
   - Operation added to room's ordered history
   - Operation broadcast to all room clients
   - Undo stack cleared (new operation invalidates redo)

5. **Client Synchronization**
   - All clients receive operation via WebSocket
   - CanvasManager renders operation locally
   - Canvas state remains synchronized

### WebSocket Protocol

#### Message Types

**Client → Server:**
```javascript
// Drawing stroke
{
  type: 'draw',
  tool: 'brush'|'eraser',
  color: '#000000',
  width: 5,
  points: [{x: 100, y: 200}, ...]
}

// Cursor movement
{
  type: 'cursor_move',
  x: 150,
  y: 250,
  isDrawing: false
}

// Undo operation
{ type: 'undo' }

// Redo operation
{ type: 'redo' }
```

**Server → Client:**
```javascript
// Initial state on connection
{
  type: 'init',
  userId: 'user_abc123',
  userColor: '#FF6B6B',
  operations: [/* all historical operations */],
  users: [/* online users */]
}

// Broadcast drawing operation
{
  type: 'draw',
  operation: {
    id: 'op_123456789',
    type: 'draw'|'erase',
    tool: 'brush',
    color: '#000000',
    width: 5,
    points: [...],
    timestamp: 123456789,
    userId: 'user_abc123'
  }
}

// Undo notification
{
  type: 'undo',
  operationId: 'op_123456789'
}

// User joined notification
{
  type: 'user_joined',
  user: {
    id: 'user_def456',
    color: '#4ECDC4',
    cursor: { x: 0, y: 0 },
    isDrawing: false
  }
}

// User left notification
{
  type: 'user_left',
  userId: 'user_def456'
}

// Cursor movement broadcast
{
  type: 'cursor_move',
  userId: 'user_def456',
  x: 200,
  y: 300,
  isDrawing: true
}
```

## Undo/Redo Strategy

### Operation History Management

The server maintains a single, ordered operation log per room:

```
Room State:
├── operations: Array<Operation>  // Ordered chronologically
└── undoStack: Array<Operation>   // Previously undone operations
```

### Undo Process

1. **Client Request**: User triggers undo (button or Ctrl+Z)
2. **Server Action**: 
   - Remove last operation from `operations` array
   - Add it to `undoStack`
   - Broadcast undo with operation ID
3. **Client Action**:
   - All clients re-render canvas from scratch
   - Skip the undone operation in the history

### Redo Process

1. **Client Request**: User triggers redo (Ctrl+Shift+Z)
2. **Server Action**:
   - Pop operation from `undoStack`
   - Add it back to `operations` array
   - Broadcast as new draw operation
3. **Client Action**:
   - Render the redone operation

### Conflict Resolution

**Scenario**: User A draws, User B undoes A's stroke

**Resolution**:
- Undo is global - any user can undo any operation
- Operation history is authoritative on server
- All clients see the same state after undo
- No locking required - last operation wins

## State Synchronization

### Deterministic Canvas State

All clients maintain identical canvas state by:

1. **Ordered Execution**: Operations processed in exact order received from server
2. **Path-based Drawing**: Using canvas path operations (not bitmap snapshots)
3. **Full History Rebuild**: On undo/redo, entire canvas redrawn from operation history

### Canvas Rendering Process

```javascript
// Operation rendering
ctx.save();
if (operation.type === 'erase') {
  ctx.globalCompositeOperation = 'destination-out';
} else {
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = operation.color;
}
ctx.lineWidth = operation.width;
ctx.lineCap = 'round';
ctx.lineJoin = 'round';

ctx.beginPath();
ctx.moveTo(points[0].x, points[0].y);
for (let i = 1; i < points.length; i++) {
  ctx.lineTo(points[i].x, points[i].y);
}
ctx.stroke();
ctx.restore();
```

## Performance Decisions

### Event Throttling

- Mouse events throttled to ~60fps (16ms minimum interval)
- Prevents server overload during rapid drawing
- Reduces network bandwidth usage

### Path-based vs Bitmap Operations

**Chosen: Path-based**
- Pros: 
  - Precise undo/redo (remove specific operation)
  - Lower memory usage over time
  - Vector-like quality
- Cons:
  - Slower full redraws
  - More complex rendering logic

**Alternative Considered: Bitmap Snapshots**
- Would store canvas state at intervals
- Faster rendering but imprecise undo
- Higher memory usage

### Canvas Layer Separation

- **Drawing Canvas**: Main drawing operations
- **Cursor Canvas**: User cursor overlays (non-destructive)
- Benefits: Cursor updates don't require full redraw

## Room Management

### Room State Structure

```javascript
Room {
  id: string,
  users: Map<userId, User>,
  drawingState: DrawingState
}

User {
  id: string,
  ws: WebSocket,
  cursor: { x, y },
  isDrawing: boolean
}

DrawingState {
  operations: Array<Operation>,
  undoStack: Array<Operation>,
  userColors: Map<userId, color>
}
```

### User Lifecycle

1. **Connection**: User assigned unique ID, color from pool
2. **Room Assignment**: Added to room based on URL path
3. **State Sync**: Sent full operation history + current users
4. **Broadcast**: Other users notified of new user
5. **Disconnection**: User removed, others notified

## Scaling Discussion

### Current Architecture (Single Server)

**Capacity**: ~500-1000 concurrent users
- Each WebSocket connection: ~10KB memory
- Operation history: ~1MB per room (1000 operations)
- CPU: Minimal, mostly I/O bound

### Bottlenecks at Scale

1. **WebSocket Connections**
   - Single server limited by file descriptors
   - Solution: WebSocket load balancer (nginx, HAProxy)

2. **Room State Memory**
   - All rooms stored in memory
   - Solution: Redis for distributed state

3. **Broadcasting**
   - O(n²) complexity per room
   - Solution: Redis Pub/Sub or message queue

### Scaling to 1000+ Users

**Architecture Changes**:

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Client    │    │   Client    │    │   Client    │
└──────┬──────┘    └──────┬──────┘    └──────┬──────┘
       │                   │                   │
       └───────────────────┴───────────────────┘
                           │
                    ┌──────┴──────┐
                    │   Load      │
                    │   Balancer  │
                    └──────┬──────┘
                           │
         ┌─────────────────┼─────────────────┐
         │                 │                 │
    ┌────┴────┐       ┌────┴────┐       ┌────┴────┐
    │ Server  │       │ Server  │       │ Server  │
    │    1    │       │    2    │       │    3    │
    └────┬────┘       └────┬────┘       └────┬────┘
         │                 │                 │
         └─────────────────┼─────────────────┘
                           │
                    ┌──────┴──────┐
                    │   Redis     │
                    │   Cluster   │
                    │             │
                    │  • Pub/Sub  │
                    │  • State    │
                    │  • Cache    │
                    └─────────────┘
```

**Implementation**:
- Multiple Node.js servers behind load balancer
- Redis Pub/Sub for cross-server broadcasting
- Redis storage for room state persistence
- Sticky sessions for room affinity

### Additional Optimizations

1. **Operation Compression**: Merge adjacent points in strokes
2. **Delta Compression**: Send only changes, not full operations
3. **Canvas Tiling**: Divide canvas into regions for partial updates
4. **CDN**: Static assets served from edge locations

## Security Considerations

- No authentication implemented (by design)
- WebSocket connections are plaintext (use WSS in production)
- Room IDs are predictable (use UUIDs in production)
- Input validation on server for coordinates and colors
- Rate limiting on WebSocket messages

## Monitoring & Debugging

**Server Metrics**:
- WebSocket connection count
- Room count and sizes
- Operation throughput
- Memory usage

**Client Metrics**:
- Connection latency
- Draw event round-trip time
- Canvas render performance

## Conclusion

This architecture provides a solid foundation for real-time collaborative drawing with:
- Deterministic state synchronization
- Global undo/redo with conflict resolution
- Efficient WebSocket communication
- Room-based isolation
- Clear scaling path for growth

The design prioritizes simplicity and correctness over premature optimization, with documented paths for scaling as needed.