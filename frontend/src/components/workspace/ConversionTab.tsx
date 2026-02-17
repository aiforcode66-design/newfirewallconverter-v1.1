import React from 'react';
import { ArrowRight, Download, ArrowRightLeft, AlertCircle } from 'lucide-react';
import Editor from '@monaco-editor/react';
import Split from 'react-split';
import type { ConversionTabProps } from '@/types/components';
import { VENDORS, VENDOR_LANG } from '@/utils/vendors';

const ConversionTab: React.FC<ConversionTabProps> = ({
    sourceCode, sourceVendor, generatedCode,
    targetVendor,
    onGenerate, onDownload, generating,
    sessionId
}) => {
    if (!sessionId) {
        return (
            <div className="animate-fade-in" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                height: '100%', gap: '16px', color: '#94a3b8'
            }}>
                <div style={{
                    width: '64px', height: '64px', borderRadius: '16px',
                    background: 'rgba(148,163,184,0.04)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                    <AlertCircle size={28} style={{ opacity: 0.3 }} />
                </div>
                <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, display: 'block', color: '#e2e8f0' }}>No Configuration Loaded</span>
                    <span style={{ fontSize: '13px', color: '#64748b', marginTop: '6px', display: 'block' }}>
                        Upload a config in the <strong>Configuration</strong> tab first
                    </span>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Conversion Toolbar */}
            <div style={{
                padding: '10px 20px',
                borderBottom: '1px solid rgba(148,163,184,0.1)',
                background: 'rgba(148,163,184,0.03)',
                display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap'
            }}>
                {/* Source → Target */}
                <span className="badge badge-info">{sourceVendor?.replace('_', ' ')}</span>
                <ArrowRight size={14} color="#475569" />
                <span className="badge badge-success">{targetVendor?.replace('_', ' ')}</span>

                <div style={{ flex: 1 }} />

                {/* Convert + Download */}
                <button className="btn-primary" style={{ padding: '8px 24px' }} onClick={onGenerate} disabled={generating}>
                    {generating
                        ? <><div className="spinner" style={{ width: 14, height: 14, position: 'relative', zIndex: 1 }} /><span style={{ position: 'relative', zIndex: 1 }}>Generating...</span></>
                        : <><ArrowRightLeft size={14} style={{ position: 'relative', zIndex: 1 }} /><span style={{ position: 'relative', zIndex: 1 }}>Convert</span></>
                    }
                </button>
                {generatedCode && (
                    <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12px' }} onClick={onDownload}>
                        <Download size={13} /> Download
                    </button>
                )}
            </div>

            {/* Split Editor */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                {generating && (
                    <div style={{
                        position: 'absolute', inset: 0, zIndex: 50,
                        background: 'rgba(11,17,32,0.85)', backdropFilter: 'blur(12px)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                            <div className="spinner" style={{ width: 48, height: 48, borderWidth: 4 }} />
                            <div style={{
                                fontSize: '18px', fontWeight: 700,
                                background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
                            }}>
                                Converting Policy...
                            </div>
                            <div style={{ fontSize: '13px', color: '#64748b' }}>Applying rules and optimization</div>
                        </div>
                    </div>
                )}
                <Split
                    className="flex h-full"
                    sizes={[50, 50]}
                    minSize={250}
                    gutterSize={6}
                    direction="horizontal"
                    cursor="col-resize"
                    gutter={() => {
                        const el = document.createElement('div');
                        el.className = 'gutter';
                        return el;
                    }}
                    style={{ display: 'flex', height: '100%' }}
                >
                    {/* Source */}
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
                        <div style={{ padding: '8px 14px', borderBottom: '1px solid rgba(148,163,184,0.08)', background: 'rgba(148,163,184,0.02)' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Source ({sourceVendor?.replace('_', ' ')})
                            </span>
                        </div>
                        <div style={{ flex: 1 }}>
                            <Editor
                                height="100%"
                                language={VENDOR_LANG[sourceVendor as keyof typeof VENDOR_LANG] || 'plaintext'}
                                value={sourceCode}
                                theme="vs-dark"
                                options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on', padding: { top: 8 }, renderLineHighlight: 'none', fontFamily: "'Fira Code', monospace" }}
                            />
                        </div>
                    </div>

                    {/* Output */}
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
                        <div style={{ padding: '8px 14px', borderBottom: '1px solid rgba(148,163,184,0.08)', background: 'rgba(148,163,184,0.02)' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: generatedCode ? '#10b981' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                Output ({targetVendor?.replace('_', ' ')}) {generatedCode ? `• ${generatedCode.split('\n').length} lines` : ''}
                            </span>
                        </div>
                        <div style={{ flex: 1 }}>
                            {generatedCode ? (
                                <Editor
                                    height="100%"
                                    language={VENDOR_LANG[targetVendor as keyof typeof VENDOR_LANG] || 'plaintext'}
                                    value={generatedCode}
                                    theme="vs-dark"
                                    options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on', padding: { top: 8 }, renderLineHighlight: 'none', fontFamily: "'Fira Code', monospace" }}
                                />
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px' }}>
                                    <ArrowRightLeft size={32} color="#334155" />
                                    <span style={{ fontSize: '14px', color: '#94a3b8' }}>Click <strong>Convert</strong> to generate output</span>
                                </div>
                            )}
                        </div>
                    </div>
                </Split>
            </div>
        </div>
    );
};

export default ConversionTab;
