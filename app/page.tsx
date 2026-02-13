'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument } from '@/lib/ragKnowledgeBase'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'
import { BsSend, BsDash, BsX, BsUpload, BsFileEarmarkText, BsCheckCircleFill, BsExclamationCircleFill, BsChatDotsFill, BsStars, BsShieldCheck, BsLightningChargeFill, BsGlobe } from 'react-icons/bs'

const AGENT_ID = '698efb03ed4ba4329f382589'
const RAG_ID = '698efaf07049059138dafefa'

const THEME_VARS = {
  '--background': '35 29% 95%',
  '--foreground': '30 22% 14%',
  '--card': '35 29% 92%',
  '--card-foreground': '30 22% 14%',
  '--primary': '27 61% 26%',
  '--primary-foreground': '35 29% 98%',
  '--secondary': '35 20% 88%',
  '--secondary-foreground': '30 22% 18%',
  '--accent': '43 75% 38%',
  '--accent-foreground': '35 29% 98%',
  '--muted': '35 15% 85%',
  '--muted-foreground': '30 20% 45%',
  '--border': '27 61% 26%',
  '--input': '35 15% 75%',
  '--ring': '27 61% 26%',
} as React.CSSProperties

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
      <div className="rounded-2xl rounded-tl-sm px-4 py-3" style={{ backgroundColor: 'hsl(35 20% 88%)' }}>
        <div className="flex gap-1.5 items-center">
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(30 20% 45%)', animationDelay: '0ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(30 20% 45%)', animationDelay: '150ms' }} />
          <span className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(30 20% 45%)', animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-1" style={{ backgroundColor: 'hsl(35 29% 92%)' }}>
      <CardContent className="p-6">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: 'hsl(27 61% 26%)', color: 'hsl(35 29% 98%)' }}>
          {icon}
        </div>
        <h3 className="font-serif font-semibold text-lg mb-2" style={{ color: 'hsl(30 22% 14%)' }}>{title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: 'hsl(30 20% 45%)' }}>{description}</p>
      </CardContent>
    </Card>
  )
}

function AgentStatusBar({ isActive }: { isActive: boolean }) {
  return (
    <div className="border-t py-3 px-4" style={{ borderColor: 'hsl(35 15% 85%)' }}>
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${isActive ? 'animate-pulse' : ''}`} style={{ backgroundColor: isActive ? 'hsl(43 75% 38%)' : 'hsl(35 15% 85%)' }} />
        <span className="text-xs" style={{ color: 'hsl(30 20% 45%)' }}>
          {isActive ? 'Lyzr Website Assistant is responding...' : 'Lyzr Website Assistant'}
        </span>
      </div>
    </div>
  )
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
  const [hasOpened, setHasOpened] = useState(false)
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
    if (!hasOpened) {
      setHasOpened(true)
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimateIn(true)
      })
    })
  }

  const handleClose = () => {
    setIsOpen(false)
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
    <div style={THEME_VARS} className="min-h-screen relative" data-theme="heritage">
      {/* Landing Page */}
      <div className="min-h-screen relative z-0" style={{ backgroundColor: 'hsl(35 29% 95%)' }}>
        {/* Header */}
        <header className="border-b" style={{ borderColor: 'hsl(35 15% 85%)', backgroundColor: 'hsl(35 29% 92%)' }}>
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'hsl(27 61% 26%)' }}>
                <BsStars className="w-5 h-5" style={{ color: 'hsl(35 29% 98%)' }} />
              </div>
              <span className="font-serif text-xl font-bold tracking-wide" style={{ color: 'hsl(30 22% 14%)' }}>Lyzr</span>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium" style={{ color: 'hsl(30 20% 45%)' }}>Sample Data</label>
              <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-6">
          {/* Hero */}
          <section className="py-20 text-center">
            <div className="max-w-3xl mx-auto">
              <Badge className="mb-6 px-4 py-1.5 text-xs font-medium border-0" style={{ backgroundColor: 'hsl(43 75% 38%)', color: 'hsl(35 29% 98%)' }}>
                Enterprise AI Agent Platform
              </Badge>
              <h1 className="font-serif text-5xl md:text-6xl font-bold leading-tight mb-6" style={{ color: 'hsl(30 22% 14%)', letterSpacing: '0.01em', lineHeight: '1.15' }}>
                Welcome to Lyzr
              </h1>
              <p className="text-lg md:text-xl leading-relaxed mb-10 max-w-2xl mx-auto" style={{ color: 'hsl(30 20% 45%)', lineHeight: '1.65' }}>
                Build, deploy, and manage autonomous AI agents for your enterprise.
                Powered by advanced language models with enterprise-grade security.
              </p>
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={handleOpen}
                  type="button"
                  className="inline-flex items-center px-8 py-3 text-base font-medium rounded-lg border-0 transition-all duration-300 hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'hsl(27 61% 26%)', color: 'hsl(35 29% 98%)' }}
                >
                  <BsChatDotsFill className="w-5 h-5 mr-2" />
                  Chat with our Assistant
                </button>
              </div>
            </div>
          </section>

          {/* Features */}
          <section className="pb-20">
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
          <section className="pb-20">
            <Card className="border shadow-sm" style={{ backgroundColor: 'hsl(35 29% 92%)', borderColor: 'hsl(35 15% 85%)' }}>
              <CardContent className="p-6">
                <h3 className="font-serif text-lg font-semibold mb-4" style={{ color: 'hsl(30 22% 14%)' }}>Powering This App</h3>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${isLoading ? 'animate-pulse' : ''}`} style={{ backgroundColor: isLoading ? 'hsl(43 75% 38%)' : 'hsl(27 61% 26%)' }} />
                    <span className="text-sm font-medium" style={{ color: 'hsl(30 22% 14%)' }}>Lyzr Website Assistant</span>
                  </div>
                  <Badge variant="outline" className="text-xs" style={{ borderColor: 'hsl(35 15% 85%)', color: 'hsl(30 20% 45%)' }}>
                    {isLoading ? 'Processing' : 'Ready'}
                  </Badge>
                  <span className="text-xs" style={{ color: 'hsl(30 20% 45%)' }}>
                    Answers questions about Lyzr products, features, pricing, and capabilities
                  </span>
                </div>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>

      {/* Floating Chat Widget - Minimized */}
      {!isOpen && (
        <button
          onClick={handleOpen}
          type="button"
          className="fixed bottom-6 right-6 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-105 hover:shadow-xl cursor-pointer"
          style={{ backgroundColor: 'hsl(27 61% 26%)', color: 'hsl(35 29% 98%)', zIndex: 9999, position: 'fixed' }}
          aria-label="Open chat"
        >
          <BsChatDotsFill className="w-6 h-6" />
        </button>
      )}

      {/* Expanded Chat Panel */}
      {isOpen && (
        <div
          className="fixed flex flex-col rounded-2xl shadow-2xl overflow-hidden"
          style={{
            bottom: '24px',
            right: '24px',
            width: '380px',
            height: '520px',
            zIndex: 9999,
            position: 'fixed',
            backgroundColor: 'hsl(35 29% 92%)',
            opacity: animateIn ? 1 : 0,
            transform: animateIn ? 'scale(1) translateY(0)' : 'scale(0.9) translateY(20px)',
            transition: 'opacity 300ms ease, transform 300ms ease',
          }}
        >
          {/* Chat Header */}
          <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ backgroundColor: 'hsl(27 61% 26%)' }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: 'hsla(35, 29%, 98%, 0.15)' }}>
                <BsStars className="w-4 h-4" style={{ color: 'hsl(35 29% 98%)' }} />
              </div>
              <div>
                <h2 className="font-serif font-semibold text-sm" style={{ color: 'hsl(35 29% 98%)' }}>Lyzr Assistant</h2>
                <p className="text-xs opacity-70" style={{ color: 'hsl(35 29% 98%)' }}>Online</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {/* KB Upload Popover */}
              <Popover>
                <PopoverTrigger asChild>
                  <button className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10" style={{ color: 'hsl(35 29% 98%)' }} aria-label="Upload document">
                    <BsUpload className="w-4 h-4" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-72 p-4" align="end" style={{ backgroundColor: 'hsl(35 29% 95%)', borderColor: 'hsl(35 15% 85%)' }}>
                  <div className="space-y-3">
                    <h4 className="font-serif font-semibold text-sm" style={{ color: 'hsl(30 22% 14%)' }}>Upload to Knowledge Base</h4>
                    <p className="text-xs" style={{ color: 'hsl(30 20% 45%)' }}>Add documents (PDF, DOCX, TXT) to improve the assistant&apos;s knowledge.</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="kb-upload"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadStatus === 'uploading'}
                      className="w-full border-2 border-dashed rounded-lg p-4 flex flex-col items-center gap-2 transition-colors hover:border-solid cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ borderColor: 'hsl(35 15% 75%)', color: 'hsl(30 20% 45%)' }}
                    >
                      {uploadStatus === 'uploading' ? (
                        <AiOutlineLoading3Quarters className="w-6 h-6 animate-spin" />
                      ) : uploadStatus === 'success' ? (
                        <BsCheckCircleFill className="w-6 h-6" style={{ color: 'hsl(140 60% 35%)' }} />
                      ) : uploadStatus === 'error' ? (
                        <BsExclamationCircleFill className="w-6 h-6" style={{ color: 'hsl(0 60% 50%)' }} />
                      ) : (
                        <BsFileEarmarkText className="w-6 h-6" />
                      )}
                      <span className="text-xs text-center">
                        {uploadMessage || 'Click to upload a file'}
                      </span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
              {/* Minimize */}
              <button onClick={handleClose} className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10" style={{ color: 'hsl(35 29% 98%)' }} aria-label="Minimize chat">
                <BsDash className="w-4 h-4" />
              </button>
              {/* Close */}
              <button onClick={handleClose} className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10" style={{ color: 'hsl(35 29% 98%)' }} aria-label="Close chat">
                <BsX className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <ScrollArea className="flex-1 overflow-hidden">
            <div className="px-4 py-3 space-y-3">
              {/* Welcome Message */}
              <div className="flex items-start gap-2">
                <div className="rounded-2xl rounded-tl-sm px-4 py-3 max-w-[85%] shadow-sm" style={{ backgroundColor: 'hsl(35 20% 88%)' }}>
                  <p className="text-sm leading-relaxed" style={{ color: 'hsl(30 22% 14%)', lineHeight: '1.65' }}>
                    Hi! I am here to help you learn about Lyzr. What would you like to know?
                  </p>
                </div>
              </div>

              {/* Messages */}
              {displayMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  onMouseEnter={() => setHoveredMessageId(msg.id)}
                  onMouseLeave={() => setHoveredMessageId(null)}
                >
                  <div className="max-w-[85%] space-y-1">
                    <div
                      className={`rounded-2xl px-4 py-3 shadow-sm ${msg.role === 'user' ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
                      style={msg.role === 'user'
                        ? { backgroundColor: 'hsl(27 61% 26%)', color: 'hsl(35 29% 98%)' }
                        : { backgroundColor: 'hsl(35 20% 88%)', color: 'hsl(30 22% 14%)' }
                      }
                    >
                      {msg.role === 'agent' ? renderMarkdown(msg.text) : (
                        <p className="text-sm leading-relaxed" style={{ lineHeight: '1.65' }}>{msg.text}</p>
                      )}
                    </div>
                    {/* Sources */}
                    {msg.role === 'agent' && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-1">
                        {msg.sources.map((source, idx) => (
                          <a
                            key={idx}
                            href={source.startsWith('http') ? source : undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-2 py-0.5 rounded-full transition-colors no-underline inline-block"
                            style={{ backgroundColor: 'hsl(35 15% 85%)', color: 'hsl(30 20% 45%)' }}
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
                      <p className={`text-xs px-1 ${msg.role === 'user' ? 'text-right' : 'text-left'}`} style={{ color: 'hsl(30 20% 45%)' }}>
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
          </ScrollArea>

          {/* Agent Status */}
          <AgentStatusBar isActive={isLoading} />

          {/* Input Footer */}
          <div className="px-3 pb-3 pt-1 shrink-0" style={{ backgroundColor: 'hsl(35 29% 94%)' }}>
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about Lyzr..."
                disabled={isLoading}
                className="flex-1 h-11 px-4 text-sm rounded-xl border outline-none transition-all duration-200 focus:ring-2 disabled:opacity-50"
                style={{
                  backgroundColor: 'hsl(35 29% 95%)',
                  borderColor: 'hsl(35 15% 75%)',
                  color: 'hsl(30 22% 14%)',
                }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading}
                className="w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                style={{ backgroundColor: 'hsl(27 61% 26%)', color: 'hsl(35 29% 98%)' }}
                aria-label="Send message"
              >
                {isLoading ? (
                  <AiOutlineLoading3Quarters className="w-5 h-5 animate-spin" />
                ) : (
                  <BsSend className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
