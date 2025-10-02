import { useState } from 'react'
import HomePage from './components/HomePage'
import Sender from './components/Sender'
import Receiver from './components/Receiver'

function App() {
  const [mode, setMode] = useState(null) // 'sender', 'receiver', or null
  const [file, setFile] = useState(null)
  const [sessionId, setSessionId] = useState('')

  const handleReset = () => {
    setMode(null)
    setFile(null)
    setSessionId('')
  }

  if (mode === 'sender') {
    return (
      <Sender 
        file={file}
        sessionId={sessionId}
        onBack={handleReset}
      />
    )
  }

  if (mode === 'receiver') {
    return (
      <Receiver 
        sessionId={sessionId}
        onBack={handleReset}
      />
    )
  }

  return (
    <HomePage 
      file={file}
      setFile={setFile}
      sessionId={sessionId}
      setSessionId={setSessionId}
      setMode={setMode}
    />
  )
}

export default App