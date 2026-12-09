import { useMutation } from '@tanstack/react-query'
import { errorMessage } from '../organizations/management'
import ConfirmButton from '../../components/ConfirmButton'
import ActionIcon from './ActionIcon'
import { recalculateTimes } from './api'
import { recalculatedEnd, type Program } from './program'

// Botão "Recalcular horários", na barra de estrutura do programa. Só aparece para admin e editor (o pai decide com canEdit).
// O recálculo nunca acontece sozinho ao reordenar: horários ajustados à mão só mudam se a pessoa pedir aqui.
export default function RecalculateTimesPanel({ program, programUrl, onChanged }: {
  program: Program; programUrl: string; onChanged: () => Promise<unknown>
}) {
  const recalculate = useMutation({
    mutationFn: () => recalculateTimes(programUrl),
    // Invalidar a query do detalhe faz a lista de itens aparecer com os horários novos.
    onSuccess: () => onChanged(),
  })
  // Calculado no próprio navegador, só para mostrar na confirmação o que vai acontecer.
  const end = recalculatedEnd(program)

  // Fragmento (<>): os elementos entram direto na barra de estrutura do pai, ao lado de "Adicionar bloco".
  return <>
    <ConfirmButton label="Recalcular horários" tone="default" confirmLabel="Recalcular"
      message={`Recalcular a partir das ${program.start_time}, somando as durações (término previsto às ${end}). `
        + 'Itens sem duração e subitens mantêm o horário.'}
      disabled={recalculate.isPending || end === undefined} onConfirm={() => recalculate.mutate()}>
      <ActionIcon name="clock" /> {recalculate.isPending ? 'Recalculando…' : 'Recalcular horários'}
    </ConfirmButton>
    {/* Explica por que o botão está desativado, em vez de deixar a pessoa adivinhar. */}
    {end === undefined && <span className="program-structure-hint">{program.start_time
      ? 'Informe a duração dos itens para recalcular os horários.'
      : 'Defina o horário de início do programa para recalcular os horários.'}</span>}
    {recalculate.isSuccess && <p role="status">Horários recalculados.</p>}
    {recalculate.isError && <p role="alert">{errorMessage(recalculate.error, 'start_time') ?? errorMessage(recalculate.error)}</p>}
  </>
}
