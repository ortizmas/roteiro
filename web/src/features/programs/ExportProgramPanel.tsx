import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../organizations/management'
import { downloadProgramPdf, exportWhatsappText } from './api'
import type { Program } from './program'

// Exportação do programa: texto para colar no WhatsApp e PDF para baixar.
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

  return <div className="program-export">
    <div className="member-role-actions">
      <button type="button" disabled={whatsapp.isPending} onClick={() => { setCopied(false); whatsapp.mutate() }}>
        {whatsapp.isPending ? 'Gerando texto…' : 'Copiar para WhatsApp'}</button>
      <button type="button" disabled={pdf.isPending} onClick={() => pdf.mutate()}>
        {pdf.isPending ? 'Gerando PDF…' : 'Baixar PDF'}</button>
    </div>
    {whatsapp.isError && <p role="alert">{errorMessage(whatsapp.error)}</p>}
    {pdf.isError && <p role="alert">{errorMessage(pdf.error)}</p>}
    {text !== undefined && <div>
      <p role="status">{copied ? 'Texto copiado. Cole no WhatsApp.' : 'Selecione o texto abaixo e copie.'}</p>
      <textarea readOnly rows={10} value={text} aria-label="Texto para WhatsApp" onFocus={(e) => e.target.select()} />
      <div className="member-role-actions">
        {!copied && <button type="button" onClick={async () => setCopied(await copy(text))}>Copiar texto</button>}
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
