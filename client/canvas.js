class CanvasManager {
  constructor() {
    this.drawingCanvas = document.getElementById('drawing-canvas');
    this.cursorCanvas = document.getElementById('cursor-canvas');
    this.drawingCtx = this.drawingCanvas.getContext('2d');
    this.cursorCtx = this.cursorCanvas.getContext('2d');
    
    this.isDrawing = false;
    this.currentPath = [];
    this.currentTool = 'brush';
    this.currentColor = '#000000';
    this.currentWidth = 5;
    
    this.operations = new Map();
    this.undoStack = [];
    
    this.cursors = new Map();
    
    this.setupCanvas();
    this.setupEventListeners();
    
    this.lastEmitTime = 0;
    this.emitThrottle = 16;
  }

  setupCanvas() {
    const rect = this.drawingCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    this.drawingCanvas.width = 1200 * dpr;
    this.drawingCanvas.height = 800 * dpr;
    this.cursorCanvas.width = 1200 * dpr;
    this.cursorCanvas.height = 800 * dpr;
    
    this.drawingCtx.scale(dpr, dpr);
    this.cursorCtx.scale(dpr, dpr);
    
    this.drawingCtx.lineCap = 'round';
    this.drawingCtx.lineJoin = 'round';
    this.drawingCtx.imageSmoothingEnabled = true;
  }

  setupEventListeners() {
    this.drawingCanvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.drawingCanvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.drawingCanvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    this.drawingCanvas.addEventListener('mouseout', this.handleMouseUp.bind(this));
    
    this.drawingCanvas.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.drawingCanvas.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.drawingCanvas.addEventListener('touchend', this.handleTouchEnd.bind(this));
  }

  getEventCoordinates(e) {
    const rect = this.drawingCanvas.getBoundingClientRect();
    const scaleX = 1200 / rect.width;
    const scaleY = 800 / rect.height;
    
    let clientX, clientY;
    
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  handleMouseDown(e) {
    e.preventDefault();
    this.isDrawing = true;
    const coords = this.getEventCoordinates(e);
    this.currentPath = [coords];
    
    this.startDrawing(coords);
  }

  handleMouseMove(e) {
    e.preventDefault();
    const coords = this.getEventCoordinates(e);
    
    if (this.isDrawing) {
      this.currentPath.push(coords);
      this.drawTo(coords);
      
      const now = Date.now();
      if (now - this.lastEmitTime > this.emitThrottle) {
        this.onDraw(this.currentTool, this.currentColor, this.currentWidth, [...this.currentPath]);
        this.lastEmitTime = now;
      }
    }
    
    this.onCursorMove(coords.x, coords.y, this.isDrawing);
  }

  handleMouseUp(e) {
    if (this.isDrawing) {
      this.isDrawing = false;
      
      if (this.currentPath.length > 1) {
        this.onDraw(this.currentTool, this.currentColor, this.currentWidth, this.currentPath);
      }
      
      this.currentPath = [];
    }
  }

  handleTouchStart(e) {
    e.preventDefault();
    this.handleMouseDown(e);
  }

  handleTouchMove(e) {
    e.preventDefault();
    this.handleMouseMove(e);
  }

  handleTouchEnd(e) {
    e.preventDefault();
    this.handleMouseUp(e);
  }

  startDrawing(coords) {
    this.drawingCtx.beginPath();
    this.drawingCtx.moveTo(coords.x, coords.y);
  }

  drawTo(coords) {
    if (this.currentTool === 'eraser') {
      this.drawingCtx.globalCompositeOperation = 'destination-out';
    } else {
      this.drawingCtx.globalCompositeOperation = 'source-over';
      this.drawingCtx.strokeStyle = this.currentColor;
    }
    
    this.drawingCtx.lineWidth = this.currentWidth;
    this.drawingCtx.lineTo(coords.x, coords.y);
    this.drawingCtx.stroke();
  }

  setTool(tool) {
    this.currentTool = tool;
  }

  setColor(color) {
    this.currentColor = color;
  }

  setWidth(width) {
    this.currentWidth = width;
  }

  executeOperation(operation) {
    this.operations.set(operation.id, operation);
    
    if (operation.type === 'draw' || operation.type === 'erase') {
      this.renderOperation(operation);
    }
  }

  renderOperation(operation) {
    if (!operation.points || operation.points.length < 2) return;
    
    this.drawingCtx.save();
    
    if (operation.type === 'erase') {
      this.drawingCtx.globalCompositeOperation = 'destination-out';
    } else {
      this.drawingCtx.globalCompositeOperation = 'source-over';
      this.drawingCtx.strokeStyle = operation.color;
    }
    
    this.drawingCtx.lineWidth = operation.width;
    this.drawingCtx.lineCap = 'round';
    this.drawingCtx.lineJoin = 'round';
    
    this.drawingCtx.beginPath();
    this.drawingCtx.moveTo(operation.points[0].x, operation.points[0].y);
    
    for (let i = 1; i < operation.points.length; i++) {
      this.drawingCtx.lineTo(operation.points[i].x, operation.points[i].y);
    }
    
    this.drawingCtx.stroke();
    this.drawingCtx.restore();
  }

  redrawAllOperations(operations) {
    this.clear();
    
    for (const operation of operations) {
      this.operations.set(operation.id, operation);
      this.renderOperation(operation);
    }
  }

  undoOperation(operationId) {
    const operations = Array.from(this.operations.values())
      .filter(op => op.id !== operationId);
    
    this.redrawAllOperations(operations);
  }

  clear() {
    this.drawingCtx.clearRect(0, 0, 1200, 800);
    this.operations.clear();
  }

  updateCursor(userId, x, y, isDrawing, color) {
    this.cursors.set(userId, { x, y, isDrawing, color });
    this.renderCursors();
  }

  removeCursor(userId) {
    this.cursors.delete(userId);
    this.renderCursors();
  }

  renderCursors() {
    this.cursorCtx.clearRect(0, 0, 1200, 800);
    
    for (const [userId, cursor] of this.cursors) {
      this.renderCursor(cursor.x, cursor.y, cursor.color, cursor.isDrawing);
    }
  }

  renderCursor(x, y, color, isDrawing) {
    this.cursorCtx.save();
    
    this.cursorCtx.strokeStyle = color;
    this.cursorCtx.fillStyle = color;
    this.cursorCtx.lineWidth = 2;
    
    if (isDrawing) {
      this.cursorCtx.beginPath();
      this.cursorCtx.arc(x, y, this.currentWidth / 2, 0, Math.PI * 2);
      this.cursorCtx.stroke();
    } else {
      this.cursorCtx.beginPath();
      this.cursorCtx.arc(x, y, 4, 0, Math.PI * 2);
      this.cursorCtx.fill();
    }
    
    this.cursorCtx.restore();
  }

  onDraw(tool, color, width, points) {
  }

  onCursorMove(x, y, isDrawing) {
  }
}

window.CanvasManager = CanvasManager;