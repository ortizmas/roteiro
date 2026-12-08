import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../organizations/management'
import ActionIcon from './ActionIcon'
import { downloadProgramPdf, exportWhatsappText } from './api'
import type { Program } from './program'

// Exportação do programa (seção do menu Compartilhar): texto para colar no WhatsApp e PDF para baixar.
// Fica disponível para todos os papéis, porque quem lê o programa pode compartilhá-lo.
export default function ExportProgramPanel({ program, programUrl }: { program: Program; programUrl: string }) {
  const [text, setText] = useState<string>()
  const [copied, setCopied] = useState(false)
  // Usamos mutations (e não useQuery) porque a exportação acontece só quando o usuário clica.
  const whatsapp = useMutation({
    mutationFn: () => exportWhatsappText(programUrl),
    onSuccess: async (exported) => {
      setText(exported)
      setCopied(await copy(exported))
    },
  })
  const pdf = useMutation({ mutationFn: () => downloadProgramPdf(programUrl, `programa-${program.date}.pdf`) })

  return <div className="share-menu-section">
    <h5>Exportar</h5>
    <button type="button" className="share-menu-item" disabled={whatsapp.isPending} onClick={() => { setCopied(false); whatsapp.mutate() }}>
      <ActionIcon name="message" /> {whatsapp.isPending ? 'Gerando texto…' : 'Copiar para WhatsApp'}</button>
    <button type="button" className="share-menu-item" disabled={pdf.isPending} onClick={() => pdf.mutate()}>
      <ActionIcon name="download" /> {pdf.isPending ? 'Gerando PDF…' : 'Baixar PDF'}</button>
    {whatsapp.isError && <p role="alert">{errorMessage(whatsapp.error)}</p>}
    {pdf.isError && <p role="alert">{errorMessage(pdf.error)}</p>}
    {copied && <p role="status">Texto copiado. Cole no WhatsApp.</p>}
    {/* Se o navegador bloquear a área de transferência, mostramos o texto para a pessoa copiar à mão. */}
    {text !== undefined && !copied && <div>
      <p role="status">Selecione o texto abaixo e copie.</p>
      <textarea readOnly rows={8} value={text} aria-label="Texto para WhatsApp" onFocus={(e) => e.target.select()} />
      <div className="share-menu-row">
        <button type="button" onClick={async () => setCopied(await copy(text))}>Copiar texto</button>
        <button type="button" onClick={() => setText(undefined)}>Fechar</button>
      </div>
    </div>}
  </div>
}

// A área de transferência pode ser bloqueada pelo navegador; nesse caso o texto continua visível para copiar à mão.
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
