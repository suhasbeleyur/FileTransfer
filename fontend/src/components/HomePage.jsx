import { useState, useEffect } from 'react'
import { Upload, Download, AlertCircle } from 'lucide-react'

function HomePage({ file, setFile, sessionId, setSessionId, setMode }) {
  const [error, setError] = useState('')
  const [browserInfo, setBrowserInfo] = useState(null)

  useEffect(() => {
    detectBrowser()
  }, [])

  const detectBrowser = () => {
    const isBrave = navigator.brave && typeof navigator.brave.isBrave === 'function'
    const isChromium = !!window.chrome
    const hasFileSystemAccess = 'showSaveFilePicker' in window
    
    setBrowserInfo({
      isBrave,
      isChromium,
      hasFileSystemAccess,
      name: isBrave ? 'Brave' : isChromium ? 'Chrome/Edge' : 'Other'
    })
  }

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0]
    if (selectedFile) {
      setFile(selectedFile)
      setError('')
    }
  }

  const handleSendClick = () => {
    if (!file) {
      setError('Please select a file first')
      return
    }
    setMode('sender')
  }

  const handleReceiveClick = () => {
    if (!sessionId) {
      setError('Please enter a session ID')
      return
    }
    setMode('receiver')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            P2P File Transfer
          </h1>
          <p className="text-gray-600">
            Secure, direct file sharing
          </p>
        </div>

        {browserInfo && (
          <div className={`mb-6 p-3 rounded-lg text-sm ${
            browserInfo.isBrave 
              ? 'bg-orange-50 border border-orange-200 text-orange-800'
              : browserInfo.hasFileSystemAccess 
                ? 'bg-green-50 border border-green-200 text-green-800'
                : 'bg-yellow-50 border border-yellow-200 text-yellow-800'
          }`}>
            <p className="font-medium">
              {browserInfo.isBrave && '🦁 Brave Browser Detected'}
              {!browserInfo.isBrave && browserInfo.hasFileSystemAccess && '✓ Full Features Available'}
              {!browserInfo.isBrave && !browserInfo.hasFileSystemAccess && '⚠ Limited Features'}
            </p>
            <p className="text-xs mt-1">
              {browserInfo.isBrave && 
                'WebRTC works! If connection fails, check Brave Shields settings.'}
              {!browserInfo.isBrave && browserInfo.hasFileSystemAccess && 
                'Direct-to-disk streaming enabled'}
              {!browserInfo.isBrave && !browserInfo.hasFileSystemAccess && 
                'Files will download to memory (browser limitation)'}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {/* Send File Section */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select a file to send
            </label>
            <input
              type="file"
              onChange={handleFileSelect}
              className="block w-full text-sm text-gray-500 
                file:mr-4 file:py-2 file:px-4 
                file:rounded-full file:border-0 
                file:text-sm file:font-semibold 
                file:bg-indigo-50 file:text-indigo-700 
                hover:file:bg-indigo-100 
                cursor-pointer"
            />
            {file && (
              <p className="mt-2 text-sm text-gray-600">
                {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>

          <button
            onClick={handleSendClick}
            disabled={!file}
            className="w-full bg-indigo-600 hover:bg-indigo-700 
              disabled:bg-gray-300 disabled:cursor-not-allowed
              text-white font-semibold py-3 px-4 rounded-lg 
              transition flex items-center justify-center gap-2"
          >
            <Upload size={20} />
            Send File
          </button>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-gray-500">or</span>
            </div>
          </div>

          {/* Receive File Section */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Enter session ID to receive
            </label>
            <input
              type="text"
              placeholder="e.g., ABC123XY"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value.toUpperCase())}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg 
                focus:ring-2 focus:ring-indigo-500 focus:border-transparent
                outline-none transition"
            />
          </div>

          <button
            onClick={handleReceiveClick}
            disabled={!sessionId}
            className="w-full bg-green-600 hover:bg-green-700 
              disabled:bg-gray-300 disabled:cursor-not-allowed
              text-white font-semibold py-3 px-4 rounded-lg 
              transition flex items-center justify-center gap-2"
          >
            <Download size={20} />
            Receive File
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
            <AlertCircle size={18} />
            <span className="text-sm">{error}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export default HomePage