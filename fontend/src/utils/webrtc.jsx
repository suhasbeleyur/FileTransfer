const SIGNALING_SERVER = 'ws://localhost:8080'

export const generateSessionId = () => {
  return Math.random().toString(36).substring(2, 10).toUpperCase()
}

export const initWebSocket = (setStatus, setError) => {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(SIGNALING_SERVER)
    
    ws.onopen = () => {
      setStatus('Connected to signaling server')
      console.log('WebSocket connected')
      resolve(ws)
    }
    
    ws.onerror = (err) => {
      setError('Failed to connect to signaling server. Is it running on port 8080?')
      console.error('❌ WebSocket error:', err)
      reject(err)
    }

    ws.onclose = () => {
      console.log('🔌 WebSocket closed')
    }
  })
}

export const createPeerConnection = (ws, sessionId, mode, setStatus, setConnected, setError) => {
  const pc = new RTCPeerConnection({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ],
    iceCandidatePoolSize: 10
  })

  pc.onicecandidate = (event) => {
    if (event.candidate && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'ice-candidate',
        candidate: event.candidate,
        sessionId,
        peerId: mode
      }))
      console.log('📤 Sent ICE candidate')
    }
  }

  pc.onicegatheringstatechange = () => {
    console.log('🧊 ICE gathering state:', pc.iceGatheringState)
    if (pc.iceGatheringState === 'complete') {
      setStatus('ICE gathering complete')
    }
  }

  pc.onconnectionstatechange = () => {
    console.log('🔗 Connection state:', pc.connectionState)
    setStatus(`Connection: ${pc.connectionState}`)
    
    if (pc.connectionState === 'connected') {
      setConnected(true)
    } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
      setConnected(false)
      setError('Connection lost')
    }
  }

  return pc
}