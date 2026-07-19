import { useEffect, useState } from 'react'
import { getPhoto } from '../db'

interface PhotoThumbProps {
  photoId: string
  onOpen: (url: string) => void
}

export default function PhotoThumb({ photoId, onOpen }: PhotoThumbProps) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    getPhoto(photoId).then((blob) => {
      if (blob && !cancelled) {
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      }
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoId])

  if (!url) return <div className="photo-thumb photo-thumb-loading" />
  return (
    <button
      className="photo-thumb"
      onClick={(e) => {
        e.stopPropagation() // open the lightbox, not the card's edit form
        onOpen(url)
      }}
    >
      <img src={url} alt="疼痛照片" />
    </button>
  )
}
