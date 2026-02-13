'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument } from '@/lib/ragKnowledgeBase'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'
import { BsSend, BsDash, BsX, BsUpload, BsFileEarmarkText, BsCheckCircleFill, BsExclamationCircleFill, BsChatDotsFill, BsStars, BsShieldCheck, BsLightningChargeFill, BsGlobe } from 'react-icons/bs'

const AGENT_ID = '698efb03ed4ba4329f382589'
const RAG_ID = '698efaf07049059138dafefa'

const colors = {
  background: 'hsl(35, 29%, 95%)',
  foreground: 'hsl(30, 22%, 14%)',
  card: 'hsl(35, 29%, 92%)',
  primary: 'hsl(27, 61%, 26%)',
  primaryFg: 'hsl(35, 29%, 98%)',
  secondary: 'hsl(35, 20%, 88%)',
  secondaryFg: 'hsl(30, 22%, 18%)',
  accent: 'hsl(43, 75%, 38%)',
  accentFg: 'hsl(35, 29%, 98%)',
  muted: 'hsl(35, 15%, 85%)',
  mutedFg: 'hsl(30, 20%, 45%)',
  input: 'hsl(35, 15%, 75%)',
  chatBg: 'hsl(35, 29%, 94%)',
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  sources?: string[]
  timestamp: number
}

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 's1',
    role: 'user',
    text: 'What is Lyzr and what does it do?',
    timestamp: Date.now() - 300000,
  },
  {
    id: 's2',
    role: 'agent',
    text: '**Lyzr** is an enterprise AI agent platform that enables organizations to build, deploy, and manage autonomous AI agents. It provides a comprehensive suite of tools for creating agents that can handle complex business workflows, from customer support to data analysis.\n\nKey capabilities include:\n- **Agent Studio** for no-code agent creation\n- **RAG Knowledge Bases** for grounding agents in your data\n- **Multi-model support** across leading AI providers\n- **Enterprise-grade security** with SOC2 compliance',
    sources: ['https://www.lyzr.ai/about', 'https://docs.lyzr.ai/getting-started'],
    timestamp: Date.now() - 290000,
  },
  {
    id: 's3',
    role: 'user',
    text: 'How does pricing work?',
    timestamp: Date.now() - 200000,
  },
  {
    id: 's4',
    role: 'agent',
    text: 'Lyzr offers flexible pricing tiers designed for teams of all sizes:\n\n### Free Tier\n- Up to 3 agents\n- 1,000 API calls/month\n- Community support\n\n### Pro Tier\n- Unlimited agents\n- 50,000 API calls/month\n- Priority support\n- Advanced analytics\n\n### Enterprise\n- Custom deployment options\n- Dedicated infrastructure\n- SLA guarantees\n- Custom integrations\n\nVisit the pricing page for the most up-to-date information.',
    sources: ['https://www.lyzr.ai/pricing'],
    timestamp: Date.now() - 190000,
  },
]

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-2 mb-0.5">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-2 mb-0.5">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-3 mb-1">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-2 px-4 py-2">
      <div className="rounded-2xl rounded-tl-sm px-4 py-3" style={{ backgroundColor: colors.secondary }}>
        <div className="flex gap-1.5 items-center">
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: colors.mutedFg, animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: colors.mutedFg, animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: colors.mutedFg, animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-1" style={{ backgroundColor: colors.card }}>
      <CardContent className="p-6">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: colors.primary, color: colors.primaryFg }}>
          {icon}
        </div>
        <h3 className="font-serif font-semibold text-lg mb-2" style={{ color: colors.foreground }}>{title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: colors.mutedFg }}>{description}</p>
      </CardContent>
    </Card>
  )
}

function ChatWidget({
  isOpen,
  onOpen,
  onClose,
  messages,
  displayMessages,
  inputValue,
  setInputValue,
  isLoading,
  onSendMessage,
  onKeyDown,
  uploadStatus,
  uploadMessage,
  onFileUpload,
  hoveredMessageId,
  setHoveredMessageId,
  animateIn,
  formatTime,
  messagesEndRef,
  inputRef,
  fileInputRef,
}: {
  isOpen: boolean
  onOpen: () => void
  onClose: () => void
  messages: ChatMessage[]
  displayMessages: ChatMessage[]
  inputValue: string
  setInputValue: (v: string) => void
  isLoading: boolean
  onSendMessage: () => void
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
  uploadStatus: 'idle' | 'uploading' | 'success' | 'error'
  uploadMessage: string
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  hoveredMessageId: string | null
  setHoveredMessageId: (id: string | null) => void
  animateIn: boolean
  formatTime: (ts: number) => string
  messagesEndRef: React.RefObject<HTMLDivElement | null>
  inputRef: React.RefObject<HTMLInputElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
}) {
  const [showUploadPanel, setShowUploadPanel] = useState(false)
  const [mounted, setMounted] = useState(false)
  const portalRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    // Create a dedicated portal container as a direct child of body
    let container = document.getElementById('chat-widget-portal') as HTMLDivElement | null
    if (!container) {
      container = document.createElement('div')
      container.id = 'chat-widget-portal'
      document.body.appendChild(container)
    }
    portalRef.current = container
    setMounted(true)

    return () => {
      // Cleanup on unmount
      if (container && container.parentNode) {
        container.parentNode.removeChild(container)
      }
    }
  }, [])

  if (!mounted || !portalRef.current) return null

  const widget = (
    <>
      {/* Floating Chat Button */}
      {!isOpen && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 2147483647,
            pointerEvents: 'auto',
            isolation: 'isolate',
          }}
        >
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onOpen()
            }}
            type="button"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: colors.primary,
              color: colors.primaryFg,
              border: 'none',
              borderColor: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15), 0 2px 4px rgba(0,0,0,0.1)',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              WebkitTapHighlightColor: 'transparent',
              outline: 'none',
              userSelect: 'none',
              position: 'relative',
              zIndex: 2147483647,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.08)'
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.2), 0 3px 8px rgba(0,0,0,0.12)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)'
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15), 0 2px 4px rgba(0,0,0,0.1)'
            }}
            aria-label="Open chat"
          >
            <BsChatDotsFill style={{ width: '24px', height: '24px' }} />
          </button>
        </div>
      )}

      {/* Expanded Chat Panel */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            width: '380px',
            height: '520px',
            zIndex: 2147483647,
            pointerEvents: 'auto',
            isolation: 'isolate',
            borderRadius: '16px',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: colors.card,
            boxShadow: '0 8px 30px rgba(0,0,0,0.12), 0 4px 10px rgba(0,0,0,0.08)',
            opacity: animateIn ? 1 : 0,
            transform: animateIn ? 'scale(1) translateY(0)' : 'scale(0.92) translateY(16px)',
            transition: 'opacity 300ms ease, transform 300ms ease',
          }}
        >
          {/* Chat Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              backgroundColor: colors.primary,
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255,255,255,0.15)',
                }}
              >
                <BsStars style={{ width: '16px', height: '16px', color: colors.primaryFg }} />
              </div>
              <div>
                <h2 style={{ fontFamily: 'serif', fontWeight: 600, fontSize: '14px', color: colors.primaryFg, margin: 0 }}>Lyzr Assistant</h2>
                <p style={{ fontSize: '12px', color: colors.primaryFg, opacity: 0.7, margin: 0 }}>Online</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {/* Upload Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setShowUploadPanel(!showUploadPanel)
                }}
                type="button"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'transparent',
                  color: colors.primaryFg,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)' }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                aria-label="Upload document"
              >
                <BsUpload style={{ width: '16px', height: '16px' }} />
              </button>
              {/* Minimize */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onClose()
                }}
                type="button"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'transparent',
                  color: colors.primaryFg,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)' }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                aria-label="Minimize chat"
              >
                <BsDash style={{ width: '16px', height: '16px' }} />
              </button>
              {/* Close */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onClose()
                }}
                type="button"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'transparent',
                  color: colors.primaryFg,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)' }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent' }}
                aria-label="Close chat"
              >
                <BsX style={{ width: '16px', height: '16px' }} />
              </button>
            </div>
          </div>

          {/* Upload Panel (replaces Popover) */}
          {showUploadPanel && (
            <div
              style={{
                padding: '16px',
                backgroundColor: colors.background,
                borderBottom: `1px solid ${colors.muted}`,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h4 style={{ fontFamily: 'serif', fontWeight: 600, fontSize: '14px', color: colors.foreground, margin: 0 }}>Upload to Knowledge Base</h4>
                <button
                  onClick={() => setShowUploadPanel(false)}
                  type="button"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.mutedFg, padding: '4px' }}
                >
                  <BsX style={{ width: '16px', height: '16px' }} />
                </button>
              </div>
              <p style={{ fontSize: '12px', color: colors.mutedFg, margin: '0 0 12px 0' }}>
                Add documents (PDF, DOCX, TXT) to improve the assistant&apos;s knowledge.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={onFileUpload}
                style={{ display: 'none' }}
                id="kb-upload"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadStatus === 'uploading'}
                type="button"
                style={{
                  width: '100%',
                  border: `2px dashed ${colors.input}`,
                  borderRadius: '8px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'transparent',
                  color: colors.mutedFg,
                  cursor: uploadStatus === 'uploading' ? 'not-allowed' : 'pointer',
                  opacity: uploadStatus === 'uploading' ? 0.5 : 1,
                  transition: 'border-style 0.2s',
                }}
                onMouseEnter={(e) => { if (uploadStatus !== 'uploading') e.currentTarget.style.borderStyle = 'solid' }}
                onMouseLeave={(e) => { e.currentTarget.style.borderStyle = 'dashed' }}
              >
                {uploadStatus === 'uploading' ? (
                  <AiOutlineLoading3Quarters className="animate-spin" style={{ width: '24px', height: '24px' }} />
                ) : uploadStatus === 'success' ? (
                  <BsCheckCircleFill style={{ width: '24px', height: '24px', color: 'hsl(140, 60%, 35%)' }} />
                ) : uploadStatus === 'error' ? (
                  <BsExclamationCircleFill style={{ width: '24px', height: '24px', color: 'hsl(0, 60%, 50%)' }} />
                ) : (
                  <BsFileEarmarkText style={{ width: '24px', height: '24px' }} />
                )}
                <span style={{ fontSize: '12px', textAlign: 'center' }}>
                  {uploadMessage || 'Click to upload a file'}
                </span>
              </button>
            </div>
          )}

          {/* Messages Area */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Welcome Message */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <div
                  style={{
                    borderRadius: '16px',
                    borderTopLeftRadius: '4px',
                    padding: '12px 16px',
                    maxWidth: '85%',
                    backgroundColor: colors.secondary,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                  }}
                >
                  <p style={{ fontSize: '14px', lineHeight: '1.65', color: colors.foreground, margin: 0 }}>
                    Hi! I am here to help you learn about Lyzr. What would you like to know?
                  </p>
                </div>
              </div>

              {/* Messages */}
              {displayMessages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  }}
                  onMouseEnter={() => setHoveredMessageId(msg.id)}
                  onMouseLeave={() => setHoveredMessageId(null)}
                >
                  <div style={{ maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div
                      style={{
                        borderRadius: '16px',
                        ...(msg.role === 'user' ? { borderTopRightRadius: '4px' } : { borderTopLeftRadius: '4px' }),
                        padding: '12px 16px',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                        backgroundColor: msg.role === 'user' ? colors.primary : colors.secondary,
                        color: msg.role === 'user' ? colors.primaryFg : colors.foreground,
                      }}
                    >
                      {msg.role === 'agent' ? renderMarkdown(msg.text) : (
                        <p style={{ fontSize: '14px', lineHeight: '1.65', margin: 0 }}>{msg.text}</p>
                      )}
                    </div>
                    {/* Sources */}
                    {msg.role === 'agent' && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', paddingLeft: '4px' }}>
                        {msg.sources.map((source, idx) => (
                          <a
                            key={idx}
                            href={source.startsWith('http') ? source : undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: '12px',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: colors.muted,
                              color: colors.mutedFg,
                              textDecoration: 'none',
                              display: 'inline-block',
                            }}
                          >
                            {(() => {
                              if (source.startsWith('http')) {
                                try { return new URL(source).hostname.replace('www.', '') } catch { return source.slice(0, 30) }
                              }
                              return source.length > 30 ? source.slice(0, 30) + '...' : source
                            })()}
                          </a>
                        ))}
                      </div>
                    )}
                    {/* Timestamp on hover */}
                    {hoveredMessageId === msg.id && (
                      <p style={{
                        fontSize: '12px',
                        paddingLeft: '4px',
                        color: colors.mutedFg,
                        margin: 0,
                        textAlign: msg.role === 'user' ? 'right' : 'left',
                      }}>
                        {formatTime(msg.timestamp)}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {/* Typing Indicator */}
              {isLoading && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Agent Status */}
          <div style={{ borderTop: `1px solid ${colors.muted}`, padding: '12px 16px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                className={isLoading ? 'animate-pulse' : ''}
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: isLoading ? colors.accent : colors.muted,
                }}
              />
              <span style={{ fontSize: '12px', color: colors.mutedFg }}>
                {isLoading ? 'Lyzr Website Assistant is responding...' : 'Lyzr Website Assistant'}
              </span>
            </div>
          </div>

          {/* Input Footer */}
          <div style={{ padding: '4px 12px 12px', backgroundColor: colors.chatBg, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask about Lyzr..."
                disabled={isLoading}
                style={{
                  flex: 1,
                  height: '44px',
                  padding: '0 16px',
                  fontSize: '14px',
                  borderRadius: '12px',
                  border: `1px solid ${colors.input}`,
                  backgroundColor: colors.background,
                  color: colors.foreground,
                  outline: 'none',
                  opacity: isLoading ? 0.5 : 1,
                }}
              />
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onSendMessage()
                }}
                disabled={!inputValue.trim() || isLoading}
                type="button"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.primary,
                  color: colors.primaryFg,
                  border: 'none',
                  cursor: (!inputValue.trim() || isLoading) ? 'not-allowed' : 'pointer',
                  opacity: (!inputValue.trim() || isLoading) ? 0.4 : 1,
                  flexShrink: 0,
                  transition: 'opacity 0.2s',
                }}
                aria-label="Send message"
              >
                {isLoading ? (
                  <AiOutlineLoading3Quarters className="animate-spin" style={{ width: '20px', height: '20px' }} />
                ) : (
                  <BsSend style={{ width: '20px', height: '20px' }} />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )

  return createPortal(widget, portalRef.current!)
}

export default function Page() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showSampleData, setShowSampleData] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [uploadMessage, setUploadMessage] = useState('')
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null)
  const [animateIn, setAnimateIn] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const displayMessages = showSampleData ? SAMPLE_MESSAGES : messages

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [displayMessages, isLoading, scrollToBottom])

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  const handleOpen = () => {
    setIsOpen(true)
    setAnimateIn(false)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimateIn(true)
      })
    })
  }

  const handleClose = () => {
    setIsOpen(false)
    setAnimateIn(false)
  }

  const handleSendMessage = async () => {
    const trimmed = inputValue.trim()
    if (!trimmed || isLoading) return

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    }

    setMessages(prev => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)

    try {
      const result = await callAIAgent(trimmed, AGENT_ID)

      const agentData = result?.response?.result
      const answerText = agentData?.answer ?? result?.response?.message ?? 'I was unable to process that request. Please try again.'
      const sources = Array.isArray(agentData?.sources) ? agentData.sources : []

      const agentMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'agent',
        text: answerText,
        sources: sources.length > 0 ? sources : undefined,
        timestamp: Date.now(),
      }

      setMessages(prev => [...prev, agentMsg])
    } catch {
      const errorMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'agent',
        text: 'Sorry, something went wrong. Please try again.',
        timestamp: Date.now(),
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadStatus('uploading')
    setUploadMessage(`Uploading ${file.name}...`)

    try {
      const result = await uploadAndTrainDocument(RAG_ID, file)
      if (result.success) {
        setUploadStatus('success')
        setUploadMessage(`${file.name} uploaded successfully!`)
      } else {
        setUploadStatus('error')
        setUploadMessage(result.error ?? 'Upload failed. Please try again.')
      }
    } catch {
      setUploadStatus('error')
      setUploadMessage('Upload failed. Please try again.')
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }

    setTimeout(() => {
      setUploadStatus('idle')
      setUploadMessage('')
    }, 4000)
  }

  const formatTime = (ts: number) => {
    const d = new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.background }}>
      {/* Landing Page */}
      {/* Header */}
      <header style={{ borderBottom: `1px solid ${colors.muted}`, backgroundColor: colors.card }}>
        <div className="max-w-6xl mx-auto" style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
              <BsStars style={{ width: '20px', height: '20px', color: colors.primaryFg }} />
            </div>
            <span style={{ fontFamily: 'serif', fontSize: '20px', fontWeight: 'bold', letterSpacing: '0.02em', color: colors.foreground }}>Lyzr</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label style={{ fontSize: '12px', fontWeight: 500, color: colors.mutedFg }}>Sample Data</label>
            <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto" style={{ padding: '0 24px' }}>
        {/* Hero */}
        <section style={{ padding: '80px 0', textAlign: 'center' }}>
          <div style={{ maxWidth: '768px', margin: '0 auto' }}>
            <Badge className="mb-6 px-4 py-1.5 text-xs font-medium border-0" style={{ backgroundColor: colors.accent, color: colors.accentFg }}>
              Enterprise AI Agent Platform
            </Badge>
            <h1 style={{ fontFamily: 'serif', fontSize: 'clamp(2.5rem, 5vw, 3.75rem)', fontWeight: 'bold', lineHeight: 1.15, marginBottom: '24px', color: colors.foreground, letterSpacing: '0.01em' }}>
              Welcome to Lyzr
            </h1>
            <p style={{ fontSize: '1.125rem', lineHeight: 1.65, marginBottom: '40px', maxWidth: '640px', marginLeft: 'auto', marginRight: 'auto', color: colors.mutedFg }}>
              Build, deploy, and manage autonomous AI agents for your enterprise.
              Powered by advanced language models with enterprise-grade security.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
              <button
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleOpen()
                }}
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '12px 32px',
                  fontSize: '16px',
                  fontWeight: 500,
                  borderRadius: '8px',
                  border: 'none',
                  borderColor: 'transparent',
                  backgroundColor: colors.primary,
                  color: colors.primaryFg,
                  cursor: 'pointer',
                  transition: 'opacity 0.2s',
                  position: 'relative',
                  zIndex: 10,
                  outline: 'none',
                  WebkitTapHighlightColor: 'transparent',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.9' }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '1' }}
              >
                <BsChatDotsFill style={{ width: '20px', height: '20px', marginRight: '8px' }} />
                Chat with our Assistant
              </button>
            </div>
          </div>
        </section>

        {/* Features */}
        <section style={{ paddingBottom: '80px' }}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard
              icon={<BsStars className="w-6 h-6" />}
              title="AI Agent Studio"
              description="Create sophisticated AI agents with a visual no-code builder. Configure behaviors, tools, and knowledge bases effortlessly."
            />
            <FeatureCard
              icon={<BsGlobe className="w-6 h-6" />}
              title="Multi-Model Support"
              description="Leverage the best AI models from OpenAI, Anthropic, Google, and more. Switch seamlessly between providers."
            />
            <FeatureCard
              icon={<BsShieldCheck className="w-6 h-6" />}
              title="Enterprise Security"
              description="SOC2 compliant with advanced encryption, role-based access control, and audit logging for peace of mind."
            />
            <FeatureCard
              icon={<BsLightningChargeFill className="w-6 h-6" />}
              title="RAG Knowledge Bases"
              description="Ground your agents in your own data. Upload documents, crawl websites, and create intelligent knowledge bases."
            />
          </div>
        </section>

        {/* Agent Info Section */}
        <section style={{ paddingBottom: '80px' }}>
          <Card className="border shadow-sm" style={{ backgroundColor: colors.card, borderColor: colors.muted }}>
            <CardContent className="p-6">
              <h3 style={{ fontFamily: 'serif', fontSize: '18px', fontWeight: 600, marginBottom: '16px', color: colors.foreground }}>Powering This App</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div
                    className={isLoading ? 'animate-pulse' : ''}
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: isLoading ? colors.accent : colors.primary,
                    }}
                  />
                  <span style={{ fontSize: '14px', fontWeight: 500, color: colors.foreground }}>Lyzr Website Assistant</span>
                </div>
                <Badge variant="outline" className="text-xs" style={{ borderColor: colors.muted, color: colors.mutedFg }}>
                  {isLoading ? 'Processing' : 'Ready'}
                </Badge>
                <span style={{ fontSize: '12px', color: colors.mutedFg }}>
                  Answers questions about Lyzr products, features, pricing, and capabilities
                </span>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Chat Widget - rendered via portal to document.body */}
      <ChatWidget
        isOpen={isOpen}
        onOpen={handleOpen}
        onClose={handleClose}
        messages={messages}
        displayMessages={displayMessages}
        inputValue={inputValue}
        setInputValue={setInputValue}
        isLoading={isLoading}
        onSendMessage={handleSendMessage}
        onKeyDown={handleKeyDown}
        uploadStatus={uploadStatus}
        uploadMessage={uploadMessage}
        onFileUpload={handleFileUpload}
        hoveredMessageId={hoveredMessageId}
        setHoveredMessageId={setHoveredMessageId}
        animateIn={animateIn}
        formatTime={formatTime}
        messagesEndRef={messagesEndRef}
        inputRef={inputRef}
        fileInputRef={fileInputRef}
      />
    </div>
  )
}
