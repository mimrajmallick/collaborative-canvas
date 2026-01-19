class CollaborativeCanvas {
  constructor() {
    this.canvasManager = new CanvasManager();
    this.wsClient = new WebSocketClient();
    
    this.currentRoomId = this.getRoomIdFromUrl();
    this.onlineUsers = new Map();
    
    this.setupWebSocketHandlers();
    this.setupUIEventListeners();
    this.setupRoomSharing();
    
    this.wsClient.setRoomId(this.currentRoomId);
    this.wsClient.connect();
  }

  getRoomIdFromUrl() {
    const pathMatch = window.location.pathname.match(/\/room\/([^\/]+)/);
    return pathMatch ? pathMatch[1] : 'default';
  }

  setupWebSocketHandlers() {
    this.wsClient.onInit = (message) => {
      this.canvasManager.redrawAllOperations(message.operations);
      this.updateUsersList(message.users);
    };

    this.wsClient.onDraw = (operation) => {
      this.canvasManager.executeOperation(operation);
    };

    this.wsClient.onUndo = (operationId) => {
      this.canvasManager.undoOperation(operationId);
    };

    this.wsClient.onCursorMove = (userId, x, y, isDrawing) => {
      const user = this.onlineUsers.get(userId);
      if (user) {
        this.canvasManager.updateCursor(userId, x, y, isDrawing, user.color);
      }
    };

    this.wsClient.onUserJoined = (user) => {
      this.onlineUsers.set(user.id, user);
      this.updateUsersList(Array.from(this.onlineUsers.values()));
    };

    this.wsClient.onUserLeft = (userId) => {
      this.onlineUsers.delete(userId);
      this.canvasManager.removeCursor(userId);
      this.updateUsersList(Array.from(this.onlineUsers.values()));
    };

    this.canvasManager.onDraw = (tool, color, width, points) => {
      this.wsClient.sendDraw(tool, color, width, points);
    };

    this.canvasManager.onCursorMove = (x, y, isDrawing) => {
      this.wsClient.sendCursorMove(x, y, isDrawing);
    };
  }

  setupUIEventListeners() {
    const toolButtons = document.querySelectorAll('.tool-btn');
    toolButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        toolButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const tool = btn.dataset.tool;
        this.canvasManager.setTool(tool);
      });
    });

    const colorPicker = document.getElementById('color-picker');
    colorPicker.addEventListener('change', (e) => {
      this.canvasManager.setColor(e.target.value);
    });

    const strokeWidth = document.getElementById('stroke-width');
    const strokeValue = document.getElementById('stroke-value');
    strokeWidth.addEventListener('input', (e) => {
      const value = e.target.value;
      strokeValue.textContent = value;
      this.canvasManager.setWidth(parseInt(value));
    });

    const undoBtn = document.getElementById('undo-btn');
    undoBtn.addEventListener('click', () => {
      this.wsClient.sendUndo();
    });

    const redoBtn = document.getElementById('redo-btn');
    redoBtn.addEventListener('click', () => {
      this.wsClient.sendRedo();
    });

    const clearBtn = document.getElementById('clear-btn');
    clearBtn.addEventListener('click', () => {
      if (confirm('Clear the entire canvas? This action cannot be undone.')) {
        this.canvasManager.clear();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            this.wsClient.sendRedo();
          } else {
            this.wsClient.sendUndo();
          }
        }
      }
    });
  }

  setupRoomSharing() {
    const roomUrlInput = document.getElementById('room-url-input');
    const copyUrlBtn = document.getElementById('copy-url-btn');
    
    if (this.currentRoomId !== 'default') {
      const roomUrl = `${window.location.origin}/room/${this.currentRoomId}`;
      roomUrlInput.value = roomUrl;
      
      copyUrlBtn.addEventListener('click', () => {
        roomUrlInput.select();
        document.execCommand('copy');
        
        const originalText = copyUrlBtn.textContent;
        copyUrlBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyUrlBtn.textContent = originalText;
        }, 2000);
      });
    } else {
      document.getElementById('room-info').style.display = 'none';
    }
  }

  updateUsersList(users) {
    const usersList = document.getElementById('users-list');
    usersList.innerHTML = '';

    const currentUser = this.wsClient.userId;
    
    users.forEach(user => {
      const userItem = document.createElement('div');
      userItem.className = 'user-item';
      
      const userColor = document.createElement('div');
      userColor.className = 'user-color';
      userColor.style.backgroundColor = user.color;
      
      const userName = document.createElement('span');
      if (user.id === currentUser) {
        userName.textContent = 'You';
        userItem.style.fontWeight = '600';
      } else {
        userName.textContent = `User ${user.id.substring(5, 9)}`;
      }
      
      if (user.isDrawing) {
        const drawingIndicator = document.createElement('span');
        drawingIndicator.textContent = ' ✏️';
        userName.appendChild(drawingIndicator);
      }
      
      userItem.appendChild(userColor);
      userItem.appendChild(userName);
      usersList.appendChild(userItem);
      
      this.onlineUsers.set(user.id, user);
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new CollaborativeCanvas();
});