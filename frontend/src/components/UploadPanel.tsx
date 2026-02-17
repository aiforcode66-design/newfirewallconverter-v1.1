import { useState, useRef, useCallback, useEffect } from 'react'
import { Upload, FileText } from 'lucide-react'
import type { UploadPanelProps } from '@/types/components'
import { VENDORS } from '@/utils/vendors'

export default function UploadPanel({ onUpload, uploading }: UploadPanelProps) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null)
    const [vendor, setVendor] = useState('cisco_asa')
    const [dragOver, setDragOver] = useState(false)
    const [progress, setProgress] = useState(0)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>
        if (uploading) {
            setProgress(0)
            interval = setInterval(() => {
                setProgress(prev => {
                    if (prev < 30) return prev + 5
                    if (prev < 60) return prev + 2
                    if (prev < 80) return prev + 1
                    if (prev < 90) return prev + 0.5
                    return prev
                })
            }, 200)
        } else {
            setProgress(100)
            const timeout = setTimeout(() => setProgress(0), 1000)
            return () => clearTimeout(timeout)
        }
        return () => clearInterval(interval)
    }, [uploading])

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        setDragOver(false)
        const file = e.dataTransfer.files[0]
        if (file) setSelectedFile(file)
    }, [])

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) setSelectedFile(file)
    }, [])

    const handleSubmit = () => {
        if (selectedFile && vendor) {
            onUpload(selectedFile, vendor)
        }
    }

    return (
        <div className="animate-fade-in" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '40px'
        }}>
            <div className="glass-card" style={{ maxWidth: '560px', width: '100%', padding: '44px' }}>
                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: '36px' }}>
                    <div style={{
                        width: '64px', height: '64px', borderRadius: '16px', margin: '0 auto 16px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))'
                    }}>
                        <Upload size={28} color="#3b82f6" />
                    </div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '6px', letterSpacing: '-0.02em', color: '#e2e8f0' }}>
                        Upload Configuration
                    </h2>
                    <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
                        Drop your firewall config file and select the source vendor
                    </p>
                </div>

                {/* Drop Zone */}
                <div
                    className={`drop-zone ${dragOver ? 'dragover' : ''}`}
                    style={{ padding: '32px', textAlign: 'center', marginBottom: '24px' }}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => inputRef.current?.click()}
                >
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".cfg,.conf,.txt,.log,.zip"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                    />
                    {selectedFile ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                            <div style={{
                                width: '40px', height: '40px', borderRadius: '10px',
                                background: 'rgba(16,185,129,0.1)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                                <FileText size={20} color="#10b981" />
                            </div>
                            <div style={{ textAlign: 'left' }}>
                                <div style={{ fontWeight: 600, fontSize: '14px', color: '#e2e8f0' }}>{selectedFile.name}</div>
                                <div style={{ color: '#64748b', fontSize: '12px', marginTop: '2px' }}>
                                    {(selectedFile.size / 1024).toFixed(1)} KB
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div style={{
                                width: '48px', height: '48px', borderRadius: '12px',
                                background: 'rgba(148,163,184,0.06)', margin: '0 auto 12px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                                <Upload size={22} color="#64748b" />
                            </div>
                            <p style={{ color: '#94a3b8', fontSize: '14px' }}>
                                Drag & drop or <span style={{ color: '#3b82f6', fontWeight: 600, cursor: 'pointer' }}>browse</span>
                            </p>
                            <p style={{ color: '#475569', fontSize: '12px', marginTop: '8px' }}>
                                .cfg, .conf, .txt, .log, .zip
                            </p>
                        </>
                    )}
                </div>

                {/* Vendor Selection */}
                <div style={{ marginBottom: '24px' }}>
                    <label className="form-label">Source Firewall Vendor</label>
                    <select
                        className="select-styled"
                        style={{ width: '100%' }}
                        value={vendor}
                        onChange={(e) => setVendor(e.target.value)}
                    >
                        {VENDORS.map(v => (
                            <option key={v.value} value={v.value}>{v.icon}  {v.label}</option>
                        ))}
                    </select>
                </div>

                {/* Submit */}
                <button
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center', padding: '14px 24px', fontSize: '0.95rem', position: 'relative', overflow: 'hidden' }}
                    onClick={handleSubmit}
                    disabled={!selectedFile || uploading}
                >
                    {uploading && (
                        <div style={{
                            position: 'absolute', left: 0, top: 0, height: '100%',
                            width: `${progress}%`,
                            background: 'linear-gradient(90deg, rgba(255,255,255,0.08), rgba(255,255,255,0.15))',
                            transition: 'width 0.2s ease-out', zIndex: 0
                        }} />
                    )}
                    <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {uploading ? (
                            <><div className="spinner" /><span>Processing... {Math.round(progress)}%</span></>
                        ) : (
                            <><Upload size={18} /> Upload & Parse</>
                        )}
                    </div>
                </button>
            </div>
        </div>
    )
}
