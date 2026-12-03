import { useEffect, useRef, useState } from 'react'

export default function ScreenRecorder() {
  const active = useRef(null)
  const stream = useRef(null)
  const url = useRef(null)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [download, setDownload] = useState('')

  useEffect(() => () => {
    if (active.current?.state === 'recording') active.current.stop()
    stream.current?.getTracks().forEach(track => track.stop())
    if (url.current) URL.revokeObjectURL(url.current)
  }, [])

  async function start() {
    setError('')
    try {
      if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) {
        throw new Error('Screen recording requires a supported browser on HTTPS or localhost.')
      }
      stream.current = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 24 }, audio: false, preferCurrentTab: true,
      })
      const options = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 4500000 }
        : { mimeType: 'video/webm' }
      const recorder = new MediaRecorder(stream.current, options)
      active.current = recorder
      const chunks = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        if (url.current) URL.revokeObjectURL(url.current)
        url.current = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }))
        setDownload(url.current)
        setRecording(false)
        stream.current?.getTracks().forEach(track => track.stop())
      }
      stream.current.getVideoTracks()[0].onended = () => {
        if (recorder.state === 'recording') recorder.stop()
      }
      recorder.start(1000)
      setRecording(true)
      setDownload('')
    } catch (err) {
      stream.current?.getTracks().forEach(track => track.stop())
      setError(err.message)
    }
  }

  return <aside className="demo-recorder" aria-label="Screen recording">
    <button onClick={start} disabled={recording}>Start screen recording</button>
    <button onClick={() => active.current?.stop()} disabled={!recording}>Stop recording</button>
    <span role="status">{recording ? 'Recording the shared surface' : error || 'Video only; add narration afterward.'}</span>
    {download && <a href={download} download="ExtractPDF4J-screen-recording.webm">Download recording</a>}
  </aside>
}
