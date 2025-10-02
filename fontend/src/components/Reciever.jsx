import { useState, useEffect, useRef } from 'react'
import { AlertCircle, Wifi, WifiOff } from 'lucide-react'
import { initWebSocket, createPeerConnection } from '../utils/webrtc'

function Receiver({ sessionId, onBack }) {
  const [status, setStatus] = useState('Connecting...')
  const [progress, setProgress] = useState(0)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [transferSpeed, setTransferSpeed] = useState(0)
  const [fileName, setFileName] = useState('')
  
  const wsRef = useRef(null)
  const pcRef = useRef(null)
  const receivedChunksRef = useRef([])
  const fileHandleRef = useRef(null)
  const writableStreamRef = useRef(null)
  const transferStartRef = useRef(0)
  const bytesTransferredRef = useRef(0)

  useEffect(() => {
    startReceiver()
    return () => {
      cleanup()
    }
  }, [])

  const cleanup = () => {
    if (pcRef.current) pcRef.current.close()
    if (wsRef.current) wsRef.current.close()
    if (writableStreamRef.current) writableStreamRef.current.close()
  }

  const startReceiver = async () => {
    try {
      const ws = await initWebSocket(setStatus, setError)
      wsRef.current = ws

      const pc = createPeerConnection(ws, sessionId, 'receiver', setStatus, setConnected, setError)
      pcRef.current = pc

      pc.ondatachannel = (event) => {
        const dataChannel = event.channel
        console.log('✅ Data channel received')

        let fileMetadata = null
        let receivedSize = 0

        dataChannel.onmessage = async (e) => {
          if (typeof e.data === 'string') {
            const msg = JSON.parse(e.data)
            
            if (msg.type === 'metadata') {
              fileMetadata = msg
              setFileName(msg.name)
              setStatus(`Receiving: ${msg.name}`)
              receivedChunksRef.current = []
              receivedSize = 0
              transferStartRef.current = Date.now()
              bytesTransferredRef.current = 0
              console.log('📦 Receiving file:', msg.name)

              // Try to use File System Access API
              if ('showSaveFilePicker' in window) {
                try {
                  const handle = await window.showSaveFilePicker({
                    suggestedName: msg.name,
                    types: [{
                      description: 'File',
                      accept: { [msg.mimeType || 'application/octet-stream']: [] }
                    }]
                  })
                  fileHandleRef.current = handle
                  const writable = await handle.createWritable()
                  writableStreamRef.current = writable
                  setStatus('Streaming to disk...')
                  console.log('💾 Streaming to disk')
                } catch (err) {
                  setStatus('Receiving to memory (fallback)...')
                  console.log('💿 Fallback to memory')
                }
              }
            } else if (msg.type === 'complete') {
              if (writableStreamRef.current) {
                await writableStreamRef.current.close()
                setStatus('File saved to disk!')
                console.log('✅ File saved to disk')
              } else {
                const blob = new Blob(receivedChunksRef.current, { 
                  type: fileMetadata?.mimeType || 'application/octet-stream' 
                })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = fileMetadata?.name || 'download'
                a.click()
                URL.revokeObjectURL(url)
                setStatus('File downloaded!')
                console.log('✅ File downloaded')
              }
              setProgress(100)
              receivedChunksRef.current = []
            }
          } else {
            // Binary data chunk
            receivedSize += e.data.byteLength
            bytesTransferredRef.current += e.data.byteLength

            if (writableStreamRef.current) {
              await writableStreamRef.current.write(e.data)
            } else {
              receivedChunksRef.current.push(e.data)
            }

            if (fileMetadata) {
              const prog = (receivedSize / fileMetadata.size) * 100
              setProgress(prog)

              const elapsed = (Date.now() - transferStartRef.current) / 1000
              const speed = bytesTransferredRef.current / elapsed / 1024 / 1024
              setTransferSpeed(speed)
            }
          }
        }

        dataChannel.onopen = () => {
          setStatus('Connected! Waiting for file...')
          setConnected(true)
          console.log('✅ Data channel opened')
        }
      }

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data)
        console.log('📨 Received:', data.type)
        
        if (data.type === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.offer))
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          console.log('📤 Sending answer')
          
          ws.send(JSON.stringify({
            type: 'answer',
            answer,
            sessionId,
            peerId: 'receiver'
          }))
        } else if (data.type === 'ice-candidate') {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate))
          console.log('✅ Added ICE candidate')
        }
      }

      // Send join message
      ws.send(JSON.stringify({
        type: 'join',
        sessionId,
        peerId: 'receiver'
      }))

    } catch (err) {
      setError('Failed to initialize receiver: ' + err.message)
      console.error('❌ Receiver error:', err)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            Receiving File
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

        <div className="mb-6 p-4 bg-green-50 rounded-lg">
          <p className="text-sm font-medium text-gray-700 mb-1">
            Session ID:
          </p>
          <code className="px-3 py-2 bg-white rounded-lg font-mono text-lg font-bold text-green-600 block">
            {sessionId}
          </code>
        </div>

        {fileName && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600 mb-1">Receiving:</p>
            <p className="font-semibold text-gray-800">{fileName}</p>
          </div>
        )}

        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-2">
            <span>{status}</span>
            <span>{progress.toFixed(1)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-green-600 h-full transition-all duration-300 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          {transferSpeed > 0 && (
            <p className="text-sm text-gray-600 mt-2 text-right">
              {transferSpeed.toFixed(2)} MB/s
            </p>
          )}
        </div>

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

export default Receiver