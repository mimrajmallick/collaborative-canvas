# Collaborative Canvas

A real-time collaborative drawing application built with HTML5 Canvas, WebSockets, and Node.js. Multiple users can draw together on the same canvas with synchronized strokes, live cursors, and global undo/redo functionality.

## Features

- **Drawing Tools**: Brush and eraser with customizable color and stroke width
- **Real-time Synchronization**: See other users' strokes as they draw
- **Live Cursors**: View cursor positions of all connected users with unique colors
- **Global Undo/Redo**: Works across all users with consistent state
- **Room-based Canvas**: Create and share drawing rooms
- **Online Users List**: See who's currently drawing
- **Responsive Design**: Works on desktop and mobile devices

## Tech Stack

- **Frontend**: Vanilla JavaScript, HTML5 Canvas API, CSS3
- **Backend**: Node.js, Express, WebSocket (ws library)
- **Architecture**: Room-based WebSocket communication with authoritative server state

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start the Server**
   ```bash
   npm start
   ```

3. **Access the Application**
   - Open your browser and navigate to `http://localhost:3000` (or the port shown in console)
   - To create or join a specific room: `http://localhost:3000/room/your-room-name`
   
   Note: The server uses port 3000 by default. If that port is unavailable, it will use a random available port. Check the console output for the actual port number.

## Testing with Multiple Users

### Method 1: Multiple Browser Windows
1. Open the application in one browser window
2. Copy the room URL from the top-right corner
3. Open new browser windows/tabs and paste the room URL
4. Start drawing - all windows will sync in real-time

### Method 2: Different Browsers
1. Open the application in Chrome
2. Copy the room URL
3. Open Firefox or Safari and paste the room URL
4. Test cross-browser compatibility

### Method 3: Multiple Devices
1. Find your local IP address (`ipconfig` on Windows, `ifconfig` on Mac/Linux)
2. Access the application using `http://[your-ip]:[port]` (check console for port)
3. Other devices on the same network can join using this URL

## Usage

### Drawing Tools
- **Brush**: Click the brush icon to draw with the selected color
- **Eraser**: Click the eraser icon to erase existing strokes
- **Color Picker**: Select any color for drawing
- **Stroke Width**: Adjust the slider to change brush/eraser size

### Collaboration Features
- **Undo/Redo**: Use the buttons or Ctrl+Z (undo), Ctrl+Shift+Z (redo)
- **Clear Canvas**: Remove all drawings (confirmation required)
- **Room Sharing**: Copy and share room URLs for collaboration
- **User Indicators**: See who's drawing with colored cursors and user list

### Keyboard Shortcuts
- `Ctrl+Z` or `Cmd+Z`: Undo
- `Ctrl+Shift+Z` or `Cmd+Shift+Z`: Redo

## Known Limitations / Bugs

1. **Canvas Size**: Fixed canvas size (1200x800px) - resizing dynamically while preserving drawings would require additional complexity
2. **No Authentication**: Anyone with the room URL can draw - intentional for simplicity
3. **Memory Usage**: Long drawing sessions with many operations may increase memory usage - no automatic cleanup implemented
4. **No Image Export**: Canvas content cannot be saved as an image - would be a simple addition
5. **Mobile Experience**: Touch support works but could be optimized further for small screens

## Architecture Overview

The application uses a centralized server architecture where:
- The server maintains the authoritative state of each canvas
- All drawing operations are stored in an ordered history
- Clients receive operations and replay them locally
- Undo/redo modifies the global operation history

See `ARCHITECTURE.md` for detailed technical documentation.

## Performance Considerations

- Drawing events are throttled to ~60fps to prevent server overload
- WebSocket messages are batched for efficiency
- Canvas operations are optimized using path-based drawing
- User cursors are rendered on a separate canvas layer

## Browser Compatibility

Tested and working on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Development

To run in development mode with auto-restart:
```bash
npm run dev
```

## Time Spent

Approximately 4-5 hours for complete implementation including:
- Backend architecture and WebSocket server
- Canvas drawing logic and optimization
- Real-time synchronization
- User interface and styling
- Documentation

## Future Improvements

- Image export functionality
- Shape tools (rectangle, circle, line)
- Text tool
- Layer support
- Drawing history timeline
- Persistent storage
- User authentication and permissions