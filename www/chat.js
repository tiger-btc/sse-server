(function () {
  const storageKeys = {
    room: 'sse-chat-room',
    password: 'sse-chat-password',
    name: 'sse-chat-name',
    maxMessages: 'sse-chat-max-messages',
    draft: 'sse-chat-draft',
  }

  const DEFAULT_MAX_MESSAGES = 200
  const MAX_FILE_BYTES = 8 * 1024 * 1024
  const icons = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18"></path><path d="M10.6 10.6A2 2 0 0 0 12 14a2 2 0 0 0 1.4-.6"></path><path d="M9.3 5.4A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a16.2 16.2 0 0 1-3 4.1"></path><path d="M6.3 6.8C3.8 8.5 2.5 12 2.5 12s3.5 7 9.5 7a10.4 10.4 0 0 0 4-.8"></path></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>',
    clipboard: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M8 12h8"></path><path d="M8 16h5"></path></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v5"></path><path d="M14 11v5"></path></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"></path><path d="m7 9 5-5 5 5"></path><path d="M20 16v4H4v-4"></path></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"></path><path d="M22 2 11 13"></path></svg>',
  }

  const state = {
    eventSource: null,
    room: 'general',
    password: '',
    name: '访客',
    maxMessages: DEFAULT_MAX_MESSAGES,
    connected: false,
    messages: [],
    seenMessageIds: new Set(),
    pendingFile: null,
    dragDepth: 0,
  }

  const els = {
    chatPanel: document.querySelector('.chat-panel'),
    status: document.getElementById('connectionStatus'),
    clearButton: document.getElementById('clearButton'),
    fileInput: document.getElementById('fileInput'),
    uploadButton: document.getElementById('uploadButton'),
    reconnectButton: document.getElementById('reconnectButton'),
    settingsForm: document.getElementById('settingsForm'),
    roomInput: document.getElementById('roomInput'),
    passwordInput: document.getElementById('passwordInput'),
    togglePasswordButton: document.getElementById('togglePasswordButton'),
    copyPasswordButton: document.getElementById('copyPasswordButton'),
    nameInput: document.getElementById('nameInput'),
    maxMessagesInput: document.getElementById('maxMessagesInput'),
    messages: document.getElementById('messages'),
    dropHint: document.getElementById('dropHint'),
    messageForm: document.getElementById('messageForm'),
    messageInput: document.getElementById('messageInput'),
    selectedFile: document.getElementById('selectedFile'),
    clipboardButton: document.getElementById('clipboardButton'),
    sendButton: document.getElementById('sendButton'),
    template: document.getElementById('messageTemplate'),
    imageViewer: document.getElementById('imageViewer'),
    viewerImage: document.getElementById('viewerImage'),
    viewerName: document.getElementById('viewerName'),
    viewerDownload: document.getElementById('viewerDownload'),
    closeImageViewer: document.getElementById('closeImageViewer'),
  }

  function loadSettings() {
    state.room = localStorage.getItem(storageKeys.room) || state.room
    state.password = localStorage.getItem(storageKeys.password) || state.password
    state.name = localStorage.getItem(storageKeys.name) || state.name
    state.maxMessages = normalizeMaxMessages(localStorage.getItem(storageKeys.maxMessages))

    els.roomInput.value = state.room
    els.passwordInput.value = state.password
    els.nameInput.value = state.name
    els.maxMessagesInput.value = String(state.maxMessages)
    els.messageInput.value = localStorage.getItem(storageKeys.draft) || ''

    persistSettings()
  }

  function saveSettings() {
    state.room = normalizeRoom(els.roomInput.value)
    state.password = els.passwordInput.value
    state.name = els.nameInput.value.trim() || '访客'
    state.maxMessages = normalizeMaxMessages(els.maxMessagesInput.value)

    els.roomInput.value = state.room
    els.nameInput.value = state.name
    els.maxMessagesInput.value = String(state.maxMessages)
    persistSettings()
    trimMessages()
  }

  function persistSettings() {
    localStorage.setItem(storageKeys.room, state.room)
    localStorage.setItem(storageKeys.password, state.password)
    localStorage.setItem(storageKeys.name, state.name)
    localStorage.setItem(storageKeys.maxMessages, String(state.maxMessages))
  }

  function normalizeRoom(value) {
    return (value || 'general').trim().replace(/\s+/g, '-').slice(0, 80) || 'general'
  }

  function normalizeMaxMessages(value) {
    const count = Number.parseInt(value, 10)
    if (!Number.isFinite(count)) return DEFAULT_MAX_MESSAGES
    return Math.min(Math.max(count, 20), 1000)
  }

  function addMessage(payload) {
    const messageId = getMessageId(payload)
    if (state.seenMessageIds.has(messageId)) {
      return false
    }

    state.seenMessageIds.add(messageId)
    state.messages.push({
      ...payload,
      id: messageId,
    })
    trimMessages()
    return true
  }

  function trimMessages() {
    const overflow = state.messages.length - state.maxMessages
    if (overflow > 0) {
      state.messages.splice(0, overflow)
    }
  }

  function deleteMessage(localId) {
    state.messages = state.messages.filter((message) => message.id !== localId)
  }

  function getMessageId(payload) {
    if (payload && typeof payload.id === 'string' && payload.id.trim()) {
      return payload.id
    }

    return `legacy:${JSON.stringify(payload)}`
  }

  function createMessageId() {
    if (crypto.randomUUID) {
      return crypto.randomUUID()
    }

    const bytes = crypto.getRandomValues(new Uint8Array(16))
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  function setStatus(text, className) {
    els.status.textContent = text
    els.status.className = `status ${className || ''}`.trim()
  }

  function setConnectedUI(isConnected) {
    els.chatPanel.classList.toggle('is-connected', isConnected)
  }

  function setIcon(button, name) {
    button.innerHTML = icons[name]
  }

  function disconnect() {
    if (state.eventSource) {
      state.eventSource.close()
      state.eventSource = null
    }

    state.connected = false
    els.sendButton.disabled = true
    els.clipboardButton.disabled = true
    els.uploadButton.disabled = true
    setConnectedUI(false)
    setStatus(`已断开：${state.room}`)
  }

  function connect() {
    if (state.eventSource) {
      state.eventSource.close()
    }

    state.connected = false
    els.sendButton.disabled = true
    els.clipboardButton.disabled = true
    els.uploadButton.disabled = true
    setConnectedUI(false)
    setStatus(`正在连接 ${state.room}...`)

    const url = `/sse/${encodeURIComponent(state.room)}`
    const eventSource = new EventSource(url)
    state.eventSource = eventSource

    eventSource.addEventListener('connected', () => {
      state.connected = true
      els.sendButton.disabled = false
      els.clipboardButton.disabled = false
      els.uploadButton.disabled = false
      setConnectedUI(true)
      setStatus(`已连接：${state.room}`, 'is-online')
    })

    eventSource.addEventListener('message', async (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (addMessage(payload)) {
          await renderMessages()
        }
      } catch {
        const added = addMessage({
          id: createMessageId(),
          sender: 'system',
          createdAt: Date.now(),
          plainText: '收到一条无法解析的消息',
        })
        if (added) {
          await renderMessages()
        }
      }
    })

    eventSource.addEventListener('error', () => {
      state.connected = false
      els.sendButton.disabled = true
      els.clipboardButton.disabled = true
      els.uploadButton.disabled = true
      setConnectedUI(false)
      setStatus(`连接中断，浏览器会自动重试：${state.room}`, 'is-error')
    })
  }

  async function sendMessage(text, file) {
    const body = {
      channel: state.room,
      event: 'message',
      data: await buildMessagePayload(text, file),
    }

    const response = await fetch('/api/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}))
      throw new Error(detail.error || '发送失败')
    }
  }

  async function buildMessagePayload(text, file) {
    const base = {
      id: createMessageId(),
      sender: state.name,
      createdAt: Date.now(),
    }
    const content = {
      text,
      attachment: file ? await createAttachment(file) : null,
    }

    if (!state.password) {
      return {
        ...base,
        encrypted: false,
        plainText: content.text,
        attachment: content.attachment,
      }
    }

    return {
      ...base,
      encrypted: true,
      cipher: await encryptText(JSON.stringify(content), state.password),
    }
  }

  async function renderMessages() {
    trimMessages()
    els.messages.textContent = ''
    els.messages.append(els.dropHint)

    if (state.messages.length === 0) {
      const empty = document.createElement('p')
      empty.className = 'empty'
      empty.textContent = '还没有消息'
      els.messages.append(empty)
      return
    }

    for (const payload of state.messages) {
      els.messages.append(await createMessageNode(payload))
    }

    els.messages.scrollTop = els.messages.scrollHeight
  }

  async function createMessageNode(payload) {
    const node = els.template.content.firstElementChild.cloneNode(true)
    const sender = payload.sender || '匿名'
    const createdAt = Number(payload.createdAt) || Date.now()
    const result = await resolveMessageContent(payload)

    node.querySelector('.sender').textContent = sender
    node.querySelector('.time').textContent = formatTime(createdAt)
    node.querySelector('.message-text').textContent = result.text
    node.querySelector('.lock-state').textContent = payload.encrypted ? '已加密' : '明文'
    renderAttachment(node.querySelector('.attachment'), result.attachment)

    if (payload.encrypted) {
      node.classList.add('is-encrypted')
    }

    if (!result.ok) {
      node.classList.add('is-failed')
    }

    const copyButton = node.querySelector('.copy-button')
    const deleteButton = node.querySelector('.delete-button')
    setIcon(copyButton, 'copy')
    setIcon(deleteButton, 'trash')

    copyButton.addEventListener('click', async () => {
      await navigator.clipboard.writeText(result.text)
      setIcon(copyButton, 'check')
      setTimeout(() => {
        setIcon(copyButton, 'copy')
      }, 1200)
    })

    deleteButton.addEventListener('click', async () => {
      deleteMessage(payload.id)
      await renderMessages()
    })

    return node
  }

  async function resolveMessageContent(payload) {
    if (!payload.encrypted) {
      return {
        ok: true,
        text: payload.plainText || '',
        attachment: payload.attachment || null,
      }
    }

    if (!state.password || !payload.cipher) {
      return { ok: false, text: '***', attachment: null }
    }

    try {
      const decrypted = await decryptText(payload.cipher, state.password)
      const content = parseDecryptedContent(decrypted)
      return {
        ok: true,
        text: content.text,
        attachment: content.attachment,
      }
    } catch {
      return { ok: false, text: '***', attachment: null }
    }
  }

  function parseDecryptedContent(value) {
    try {
      const content = JSON.parse(value)
      if (content && typeof content === 'object') {
        return {
          text: content.text || '',
          attachment: content.attachment || null,
        }
      }
    } catch {
      return { text: value, attachment: null }
    }

    return { text: String(value || ''), attachment: null }
  }

  function renderAttachment(container, attachment) {
    container.textContent = ''
    if (!attachment || !getAttachmentHref(attachment)) return

    if (isImageAttachment(attachment)) {
      const frame = document.createElement('div')
      frame.className = 'attachment-image-frame'

      const image = document.createElement('img')
      image.className = 'attachment-image'
      image.src = getAttachmentHref(attachment)
      image.alt = attachment.name || 'image'
      image.loading = 'lazy'
      image.addEventListener('click', () => openImageViewer(attachment))

      frame.append(image)
      container.append(frame, createAttachmentCard(attachment))
      return
    }

    container.append(createAttachmentCard(attachment))
  }

  function createAttachmentCard(attachment) {
    const card = document.createElement('div')
    card.className = 'attachment-card'

    const meta = document.createElement('div')
    meta.className = 'attachment-meta'

    const name = document.createElement('p')
    name.className = 'attachment-name'
    name.textContent = attachment.name || 'file'

    const size = document.createElement('p')
    size.className = 'attachment-size'
    size.textContent = formatBytes(attachment.size || 0)

    meta.append(name, size)
    card.append(meta, createDownloadLink(attachment))
    return card
  }

  function createDownloadLink(attachment) {
    const link = document.createElement('a')
    link.className = 'download-link'
    link.href = getAttachmentHref(attachment)
    link.download = attachment.name || 'download'
    link.textContent = '下载'
    return link
  }

  function isImageAttachment(attachment) {
    if (attachment.type && attachment.type.startsWith('image/')) {
      return true
    }

    return /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(attachment.name || attachment.url || '')
  }

  function openImageViewer(attachment) {
    els.viewerImage.src = getAttachmentHref(attachment)
    els.viewerImage.alt = attachment.name || 'image'
    els.viewerName.textContent = attachment.name || 'image'
    els.viewerDownload.href = getAttachmentHref(attachment)
    els.viewerDownload.download = attachment.name || 'image'
    els.imageViewer.classList.add('is-open')
    els.imageViewer.setAttribute('aria-hidden', 'false')
    els.closeImageViewer.focus()
  }

  function closeImageViewer() {
    els.imageViewer.classList.remove('is-open')
    els.imageViewer.setAttribute('aria-hidden', 'true')
    els.viewerImage.removeAttribute('src')
  }

  async function createAttachment(file) {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`文件不能超过 ${formatBytes(MAX_FILE_BYTES)}`)
    }

    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name || 'file'),
      },
      body: file,
    })

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}))
      throw new Error(detail.error || '上传文件失败')
    }

    return response.json()
  }

  function getAttachmentHref(attachment) {
    return attachment.url || attachment.dataUrl || ''
  }

  function setPendingFile(file) {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setStatus(`文件不能超过 ${formatBytes(MAX_FILE_BYTES)}`, 'is-error')
      return
    }

    state.pendingFile = file
    els.selectedFile.textContent = `${file.name || 'file'} · ${formatBytes(file.size)}`
  }

  function clearPendingFile() {
    state.pendingFile = null
    els.selectedFile.textContent = ''
  }

  async function sendCurrentMessage(fileOverride, textOverride) {
    const text = textOverride === undefined ? els.messageInput.value.trim() : textOverride.trim()
    const file = fileOverride === undefined ? state.pendingFile : fileOverride
    if (!state.connected) {
      setStatus('未连接，无法发送', 'is-error')
      return
    }
    if (!text && !file) return

    els.sendButton.disabled = true
    els.clipboardButton.disabled = true
    try {
      await sendMessage(text, file)
      if (textOverride === undefined) {
        els.messageInput.value = ''
        localStorage.removeItem(storageKeys.draft)
      }
      clearPendingFile()
    } catch (error) {
      setStatus(error.message, 'is-error')
    } finally {
      els.sendButton.disabled = !state.connected
      els.clipboardButton.disabled = !state.connected
      els.uploadButton.disabled = !state.connected
      els.messageInput.focus()
    }
  }

  function setDragging(isDragging) {
    els.messages.classList.toggle('is-dragging', isDragging)
  }

  function hasDraggedFile(event) {
    return Array.from(event.dataTransfer?.types || []).includes('Files')
  }

  function getFirstFile(dataTransfer) {
    if (!dataTransfer) return null
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      return dataTransfer.files[0]
    }

    for (const item of dataTransfer.items || []) {
      if (item.kind === 'file') {
        return item.getAsFile()
      }
    }

    return null
  }

  function fileExtensionFromType(type) {
    const subtype = (type || '').split('/')[1] || 'bin'
    return subtype.replace(/[^a-z0-9.+-]/gi, '') || 'bin'
  }

  async function sendClipboard() {
    if (!state.connected) {
      setStatus('未连接，无法发送剪切板', 'is-error')
      return
    }

    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read()
        for (const item of items) {
          const fileType = item.types.find((type) => type.startsWith('image/') || !type.startsWith('text/'))
          if (fileType) {
            const blob = await item.getType(fileType)
            const file = new File([blob], `clipboard-${Date.now()}.${fileExtensionFromType(fileType)}`, {
              type: fileType,
            })
            await sendCurrentMessage(file)
            return
          }
        }
      }

      if (navigator.clipboard?.readText) {
        const text = (await navigator.clipboard.readText()).trim()
        if (text) {
          await sendCurrentMessage(null, text)
          return
        }
      }

      setStatus('剪切板没有可发送的内容', 'is-error')
    } catch (error) {
      setStatus(error.message || '读取剪切板失败', 'is-error')
    }
  }

  async function encryptText(text, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const key = await deriveKey(password, salt)
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(text)
    )

    return {
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: 150000,
      salt: toBase64(salt),
      iv: toBase64(iv),
      data: toBase64(new Uint8Array(encrypted)),
    }
  }

  async function decryptText(cipher, password) {
    const salt = fromBase64(cipher.salt)
    const iv = fromBase64(cipher.iv)
    const data = fromBase64(cipher.data)
    const key = await deriveKey(password, salt)
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
    return new TextDecoder().decode(decrypted)
  }

  async function deriveKey(password, salt) {
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    )

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 150000,
        hash: 'SHA-256',
      },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    )
  }

  function toBase64(bytes) {
    let binary = ''
    for (const byte of bytes) {
      binary += String.fromCharCode(byte)
    }
    return btoa(binary)
  }

  function fromBase64(value) {
    const binary = atob(value)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  }

  function formatTime(timestamp) {
    return new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(timestamp))
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B'
    const units = ['B', 'KB', 'MB', 'GB']
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
    const value = bytes / 1024 ** index
    return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`
  }

  els.settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    saveSettings()
    await renderMessages()
    connect()
  })

  els.roomInput.addEventListener('input', saveSettings)

  els.passwordInput.addEventListener('input', async () => {
    saveSettings()
    await renderMessages()
  })

  els.togglePasswordButton.addEventListener('click', () => {
    const isHidden = els.passwordInput.type === 'password'
    els.passwordInput.type = isHidden ? 'text' : 'password'
    setIcon(els.togglePasswordButton, isHidden ? 'eyeOff' : 'eye')
    els.togglePasswordButton.title = isHidden ? '隐藏密码' : '显示密码'
    els.togglePasswordButton.setAttribute('aria-label', isHidden ? '隐藏密码' : '显示密码')
    els.passwordInput.focus()
  })

  els.copyPasswordButton.addEventListener('click', async () => {
    if (!els.passwordInput.value) return
    await navigator.clipboard.writeText(els.passwordInput.value)
    setIcon(els.copyPasswordButton, 'check')
    setTimeout(() => {
      setIcon(els.copyPasswordButton, 'copy')
    }, 1200)
  })

  els.nameInput.addEventListener('input', saveSettings)

  els.maxMessagesInput.addEventListener('input', async () => {
    saveSettings()
    await renderMessages()
  })

  els.clearButton.addEventListener('click', () => {
    disconnect()
  })

  els.uploadButton.addEventListener('click', () => {
    if (!state.connected) {
      setStatus('未连接，无法上传文件', 'is-error')
      return
    }
    els.fileInput.click()
  })

  els.fileInput.addEventListener('change', async () => {
    const file = els.fileInput.files[0]
    els.fileInput.value = ''
    if (file) {
      await sendCurrentMessage(file)
    }
  })

  els.reconnectButton.addEventListener('click', () => {
    saveSettings()
    connect()
  })

  els.messageForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    await sendCurrentMessage()
  })

  els.clipboardButton.addEventListener('click', sendClipboard)

  els.closeImageViewer.addEventListener('click', closeImageViewer)

  els.imageViewer.addEventListener('click', (event) => {
    if (event.target.matches('[data-close-viewer]')) {
      closeImageViewer()
    }
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && els.imageViewer.classList.contains('is-open')) {
      closeImageViewer()
    }
  })

  els.messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      els.messageForm.requestSubmit()
    }
  })

  els.messageInput.addEventListener('input', () => {
    localStorage.setItem(storageKeys.draft, els.messageInput.value)
  })

  els.messages.addEventListener('dragenter', (event) => {
    if (!hasDraggedFile(event)) return
    event.preventDefault()
    state.dragDepth += 1
    setDragging(true)
  })

  els.messages.addEventListener('dragover', (event) => {
    if (!hasDraggedFile(event)) return
    event.preventDefault()
  })

  els.messages.addEventListener('dragleave', () => {
    state.dragDepth = Math.max(0, state.dragDepth - 1)
    setDragging(state.dragDepth > 0)
  })

  els.messages.addEventListener('drop', async (event) => {
    event.preventDefault()
    state.dragDepth = 0
    setDragging(false)
    const file = getFirstFile(event.dataTransfer)
    if (file) {
      await sendCurrentMessage(file)
    }
  })

  window.addEventListener('dragover', (event) => {
    if (hasDraggedFile(event)) {
      event.preventDefault()
    }
  })

  window.addEventListener('drop', (event) => {
    if (hasDraggedFile(event)) {
      event.preventDefault()
      state.dragDepth = 0
      setDragging(false)
    }
  })

  loadSettings()
  setIcon(els.togglePasswordButton, 'eye')
  setIcon(els.copyPasswordButton, 'copy')
  setIcon(els.uploadButton, 'upload')
  setIcon(els.clipboardButton, 'clipboard')
  setIcon(els.sendButton, 'send')
  els.uploadButton.disabled = true
  els.clipboardButton.disabled = true
  renderMessages()
  connect()
})()
