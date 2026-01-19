class WebSocketClient {
  constructor() {
    this.ws = null;
    this.userId = null;
    this.userColor = null;
    this.roomId = 'default';
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    
    this.messageHandlers = new Map();
    this.setupMessageHandlers();
  }

  connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/room/${this.roomId}`;
    
    try {
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        console.log('Connected to server');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.updateStatus('Connected', true);
      };
      
      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      };
      
      this.ws.onclose = () => {
        console.log('Disconnected from server');
        this.isConnected = false;
        this.updateStatus('Disconnected', false);
        this.attemptReconnect();
      };
      
      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.updateStatus('Connection Error', false);
      };
    } catch (error) {
      console.error('Error creating WebSocket:', error);
      this.updateStatus('Connection Failed', false);
    }
  }

  setupMessageHandlers() {
    this.messageHandlers.set('init', this.handleInit.bind(this));
    this.messageHandlers.set('draw', this.handleDraw.bind(this));
    this.messageHandlers.set('undo', this.handleUndo.bind(this));
    this.messageHandlers.set('cursor_move', this.handleCursorMove.bind(this));
    this.messageHandlers.set('user_joined', this.handleUserJoined.bind(this));
    this.messageHandlers.set('user_left', this.handleUserLeft.bind(this));
  }

  handleMessage(message) {
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      handler(message);
    } else {
      console.warn('Unknown message type:', message.type);
    }
  }

  handleInit(message) {
    this.userId = message.userId;
    this.userColor = message.userColor;
    
    if (this.onInit) {
      this.onInit(message);
    }
    
    this.updateStatus('Connected', true);
  }

  handleDraw(message) {
    if (this.onDraw) {
      this.onDraw(message.operation);
    }
  }

  handleUndo(message) {
    if (this.onUndo) {
      this.onUndo(message.operationId);
    }
  }

  handleCursorMove(message) {
    if (this.onCursorMove && message.userId !== this.userId) {
      this.onCursorMove(message.userId, message.x, message.y, message.isDrawing);
    }
  }

  handleUserJoined(message) {
    if (this.onUserJoined) {
      this.onUserJoined(message.user);
    }
  }

  handleUserLeft(message) {
    if (this.onUserLeft) {
      this.onUserLeft(message.userId);
    }
  }

  send(message) {
    if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
      return true;
    } else {
      console.warn('WebSocket not connected, message not sent:', message);
      return false;
    }
  }

  sendDraw(tool, color, width, points) {
    return this.send({
      type: 'draw',
      tool: tool,
      color: color,
      width: width,
      points: points
    });
  }

  sendCursorMove(x, y, isDrawing) {
    return this.send({
      type: 'cursor_move',
      x: x,
      y: y,
      isDrawing: isDrawing
    });
  }

  sendUndo() {
    return this.send({ type: 'undo' });
  }

  sendRedo() {
    return this.send({ type: 'redo' });
  }

  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.updateStatus('Connection Failed', false);
      return;
    }
    
    this.reconnectAttempts++;
    this.updateStatus(`Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`, false);
    
    setTimeout(() => {
      this.connect();
    }, this.reconnectDelay * this.reconnectAttempts);
  }

  updateStatus(text, connected) {
    const statusText = document.getElementById('status-text');
    const statusDot = document.querySelector('.status-dot');
    
    if (statusText) {
      statusText.textContent = text;
    }
    
    if (statusDot) {
      if (connected) {
        statusDot.classList.add('connected');
      } else {
        statusDot.classList.remove('connected');
      }
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  setRoomId(roomId) {
    this.roomId = roomId || 'default';
  }
}

window.WebSocketClient = WebSocketClient;