import { useState, useEffect, useRef } from 'react'
import { Upload, Copy, Check, AlertCircle, Wifi, WifiOff } from 'lucide-react'
import { initWebSocket, createPeerConnection, generateSessionId } from '../utils/webrtc'

const CHUNK_SIZE = 16384

function Sender({ file, sessionId: initialSessionId, onBack }) {
  const [sessionId, setSessionId] = useState(initialSessionId || '')
  const [status, setStatus] = useState('Initializing...')
  const [progress, setProgress] = useState(0)
  const [connected, setConnected] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [transferSpeed, setTransferSpeed] = useState(0)
  
  const wsRef = useRef(null)
  const pcRef = useRef(null)
  const dataChannelRef = useRef(null)
  const transferStartRef = useRef(0)
  const bytesTransferredRef = useRef(0)

  useEffect(() => {
    startSender()
    return () => {
      cleanup()
    }
  }, [])

  const cleanup = () => {
    if (dataChannelRef.current) dataChannelRef.current.close()
    if (pcRef.current) pcRef.current.close()
    if (wsRef.current) wsRef.current.close()
  }

  const startSender = async () => {
    const id = generateSessionId()
    setSessionId(id)

    try {
      const ws = await initWebSocket(setStatus, setError)
      wsRef.current = ws

      const pc = createPeerConnection(ws, id, 'sender', setStatus, setConnected, setError)
      pcRef.current = pc

      // Create data channel
      const dataChannel = pc.createDataChannel('fileTransfer', { ordered: true })

      dataChannel.onopen = () => {
        setStatus('Ready to send file')
        setConnected(true)
        console.log('✅ Data channel opened')
      }

      dataChannel.onclose = () => {
        setStatus('Transfer complete')
        setConnected(false)
        console.log('🔌 Data channel closed')
      }

      dataChannelRef.current = dataChannel

      // Create and send offer
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      console.log('📤 Sending offer')

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data)
        console.log('📨 Received:', data.type)
        
        if (data.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer))
          console.log('✅ Set remote description (answer)')
        } else if (data.type === 'ice-candidate') {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate))
          console.log('✅ Added ICE candidate')
        }
      }

      ws.send(JSON.stringify({
        type: 'offer',
        offer,
        sessionId: id,
        peerId: 'sender'
      }))

    } catch (err) {
      setError('Failed to initialize sender: ' + err.message)
      console.error('❌ Sender error:', err)
    }
  }

  const sendFile = async () => {
    if (!file || !dataChannelRef.current || dataChannelRef.current.readyState !== 'open') {
      setError('Not ready to send file')
      return
    }

    setStatus('Sending file...')
    setProgress(0)
    transferStartRef.current = Date.now()
    bytesTransferredRef.current = 0

    const reader = file.stream().getReader()
    
    // Send file metadata
    dataChannelRef.current.send(JSON.stringify({
      type: 'metadata',
      name: file.name,
      size: file.size,
      mimeType: file.type
    }))

    let offset = 0
    
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        // Wait if buffer is full
        while (dataChannelRef.current.bufferedAmount > CHUNK_SIZE * 4) {
          await new Promise(resolve => setTimeout(resolve, 10))
        }

        dataChannelRef.current.send(value)
        offset += value.length
        bytesTransferredRef.current += value.length
        
        const prog = (offset / file.size) * 100
        setProgress(prog)

        // Calculate speed
        const elapsed = (Date.now() - transferStartRef.current) / 1000
        const speed = bytesTransferredRef.current / elapsed / 1024 / 1024
        setTransferSpeed(speed)
      }

      // Send completion signal
      dataChannelRef.current.send(JSON.stringify({ type: 'complete' }))
      setStatus('File sent successfully!')
      setProgress(100)
      console.log('✅ File sent successfully')
      
    } catch (err) {
      setError('Error sending file: ' + err.message)
      console.error('❌ Send error:', err)
    }
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(sessionId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            Sending File
          </h2>
          <div className="flex items-center gap-2">
            {connected ? (
              <div className="flex items-center gap-2 text-green-600">
                <Wifi size={20} />
                <span className="text-sm font-medium">Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-gray-400">
                <WifiOff size={20} />
                <span className="text-sm font-medium">Connecting...</span>
              </div>
            )}
          </div>
        </div>

        {sessionId && (
          <div className="mb-6 p-4 bg-indigo-50 rounded-lg">
            <p className="text-sm font-medium text-gray-700 mb-2">
              Share this session ID with the receiver:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-4 py-3 bg-white rounded-lg font-mono text-lg font-bold text-indigo-600">
                {sessionId}
              </code>
              <button
                onClick={copyToClipboard}
                className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition"
              >
                {copied ? <Check size={20} /> : <Copy size={20} />}
              </button>
            </div>
          </div>
        )}

        {file && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">File:</p>
            <p className="font-semibold text-gray-800">{file.name}</p>
            <p className="text-sm text-gray-600">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
        )}

        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>{status}</span>
            <span>{progress.toFixed(1)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-indigo-600 h-full transition-all duration-300 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          {transferSpeed > 0 && (
            <p className="text-sm text-gray-600 mt-2 text-right">
              {transferSpeed.toFixed(2)} MB/s
            </p>
          )}
        </div>

        {connected && progress === 0 && (
          <button
            onClick={sendFile}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-lg transition flex items-center justify-center gap-2"
          >
            <Upload size={20} />
            Start Transfer
          </button>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
            <AlertCircle size={18} />
            <span className="text-sm">{error}</span>
          </div>
        )}

        <button
          onClick={onBack}
          className="w-full mt-4 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-lg transition"
        >
          Cancel & Return
        </button>
      </div>
    </div>
  )
}

export default Sender