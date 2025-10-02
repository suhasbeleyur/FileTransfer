const express = require('express');
const { WebSocketServer } = require('ws');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    connections: sessions.size,
    timestamp: new Date().toISOString()
  });
});

const server = app.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
  console.log(`WebSocket: ws://localhost:${PORT}`);
  console.log(`HTTP: http://localhost:${PORT}`);
});

const wss = new WebSocketServer({ server });

const sessions = new Map();
const peers = new WeakMap();

wss.on('connection', (ws) => {
  console.log('New client connected');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      const { type, sessionId, peerId } = data;

      console.log(`Received: ${type} for session: ${sessionId}`);

      if (sessionId && peerId) {
        peers.set(ws, { sessionId, peerId });
      }

      if (sessionId) {
        if (!sessions.has(sessionId)) {
          sessions.set(sessionId, []);
        }
        
        const sessionPeers = sessions.get(sessionId);
        if (!sessionPeers.includes(ws)) {
          sessionPeers.push(ws);
          console.log(`Added peer to session ${sessionId}. Total peers: ${sessionPeers.length}`);
        }
      }

      if (sessionId && sessions.has(sessionId)) {
        const sessionPeers = sessions.get(sessionId);
        
        sessionPeers.forEach(peer => {
          if (peer !== ws && peer.readyState === peer.OPEN) {
            peer.send(message.toString());
            console.log(`Relayed ${type} to peer in session ${sessionId}`);
          }
        });
      }

    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Invalid message format' 
      }));
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected!!');
    
    const peerInfo = peers.get(ws);
    
    if (peerInfo && peerInfo.sessionId) {
      const sessionId = peerInfo.sessionId;
      if (sessions.has(sessionId)) {
        const sessionPeers = sessions.get(sessionId);
        const index = sessionPeers.indexOf(ws);
        if (index > -1) {
          sessionPeers.splice(index, 1);
          console.log(`Removed peer from session: ${sessionId}`);
        }
        
        if (sessionPeers.length === 0) {
          sessions.delete(sessionId);
          console.log(`Cleaned up empty session: ${sessionId}`);
        } else {
          sessionPeers.forEach(peer => {
            if (peer.readyState === peer.OPEN) {
              peer.send(JSON.stringify({ 
                type: 'peer-disconnected',
                sessionId 
              }));
            }
          });
        }
      }
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  ws.send(JSON.stringify({ 
    type: 'welcome', 
    message: 'Connected to signaling server' 
  }));
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});