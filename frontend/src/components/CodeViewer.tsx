import Editor from '@monaco-editor/react'
import { Code2, FileOutput, ArrowRightLeft } from 'lucide-react'
import Split from 'react-split'
import type { CodeViewerProps } from '@/types/components'
import { VENDOR_LANG } from '@/utils/vendors'

export default function CodeViewer({ sourceCode, generatedCode, sourceVendor, targetVendor, parsedObjects }: CodeViewerProps) {
    return (
        <div className="animate-slide-up" style={{
            height: '100%', display: 'flex', flexDirection: 'column',
            border: '1px solid rgba(148,163,184,0.1)', borderRadius: '12px',
            overflow: 'hidden', background: 'rgba(15,23,42,0.5)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.15)'
        }}>
            <Split
                className="flex-1 flex"
                sizes={[50, 50]}
                minSize={300}
                expandToMin={false}
                gutterSize={6}
                gutterAlign="center"
                snapOffset={30}
                dragInterval={1}
                direction="horizontal"
                cursor="col-resize"
                gutter={() => {
                    const el = document.createElement('div')
                    el.className = 'gutter'
                    return el
                }}
            >
                {/* Source Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
                    <div style={{
                        padding: '10px 16px', borderBottom: '1px solid rgba(148,163,184,0.1)',
                        background: 'rgba(148,163,184,0.03)',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{
                                width: '24px', height: '24px', borderRadius: '6px',
                                background: 'rgba(59,130,246,0.1)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                                <Code2 size={12} color="#3b82f6" />
                            </div>
                            <span style={{
                                fontSize: '11px', fontWeight: 700, textTransform: 'uppercase',
                                letterSpacing: '0.06em', color: '#64748b'
                            }}>
                                Source: {sourceVendor?.replace('_', ' ') || 'Unknown'}
                            </span>
                        </div>
                        <span style={{ fontSize: '11px', color: '#475569', fontFamily: 'var(--font-mono)' }}>
                            {sourceCode ? `${sourceCode.split('\n').length} lines` : 'Empty'}
                        </span>
                    </div>
                    <div style={{ flex: 1, position: 'relative' }}>
                        <Editor
                            height="100%"
                            language={VENDOR_LANG[sourceVendor] || 'plaintext'}
                            value={sourceCode}
                            theme="vs-dark"
                            options={{
                                readOnly: true, minimap: { enabled: false }, fontSize: 13,
                                lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on',
                                padding: { top: 12 }, renderLineHighlight: 'none',
                                fontFamily: "'Fira Code', monospace", fontLigatures: true,
                            }}
                        />
                    </div>
                </div>

                {/* Result Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
                    <div style={{
                        padding: '10px 16px', borderBottom: '1px solid rgba(148,163,184,0.1)',
                        background: 'rgba(148,163,184,0.03)',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {generatedCode ? (
                                <div style={{
                                    width: '24px', height: '24px', borderRadius: '6px',
                                    background: 'rgba(16,185,129,0.1)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <FileOutput size={12} color="#10b981" />
                                </div>
                            ) : (
                                <div style={{
                                    width: '24px', height: '24px', borderRadius: '6px',
                                    background: 'rgba(245,158,11,0.1)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <ArrowRightLeft size={12} color="#f59e0b" />
                                </div>
                            )}
                            <span style={{
                                fontSize: '11px', fontWeight: 700, textTransform: 'uppercase',
                                letterSpacing: '0.06em', color: '#64748b'
                            }}>
                                {generatedCode ? `Target: ${targetVendor}` : 'Parsed Objects'}
                            </span>
                        </div>
                        <span style={{ fontSize: '11px', color: '#475569', fontFamily: 'var(--font-mono)' }}>
                            {generatedCode ? `${generatedCode.split('\n').length} lines` : parsedObjects ? `${Object.keys(parsedObjects || {}).length} objects` : ''}
                        </span>
                    </div>
                    <div style={{ flex: 1, position: 'relative' }}>
                        {generatedCode ? (
                            <Editor
                                height="100%"
                                language={VENDOR_LANG[targetVendor] || 'plaintext'}
                                value={generatedCode}
                                theme="vs-dark"
                                options={{
                                    readOnly: true, minimap: { enabled: false }, fontSize: 13,
                                    lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on',
                                    padding: { top: 12 }, renderLineHighlight: 'none',
                                    fontFamily: "'Fira Code', monospace", fontLigatures: true,
                                }}
                            />
                        ) : parsedObjects ? (
                            <div style={{ padding: '16px', overflow: 'auto', height: '100%', fontSize: '12px', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                                <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(parsedObjects, null, 2)}</pre>
                            </div>
                        ) : (
                            <div style={{
                                display: 'flex', flexDirection: 'column', alignItems: 'center',
                                justifyContent: 'center', height: '100%', color: '#94a3b8', gap: '16px'
                            }}>
                                <div style={{
                                    width: '64px', height: '64px', borderRadius: '16px',
                                    background: 'rgba(148,163,184,0.04)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <FileOutput size={28} style={{ opacity: 0.3 }} />
                                </div>
                                <div style={{ textAlign: 'center' }}>
                                    <span style={{ fontSize: '14px', fontWeight: 500, display: 'block' }}>Ready to convert</span>
                                    <span style={{ fontSize: '12px', color: '#475569', marginTop: '4px', display: 'block' }}>Click "Convert" to generate config</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </Split>
        </div>
    )
}
