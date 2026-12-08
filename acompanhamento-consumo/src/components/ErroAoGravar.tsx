import { Modal } from '@gia-cb/ui'
import { ehRecusaDeAmbienteDeTeste } from '../helpers'
import { MensagemErro } from './MensagemErro'

interface Props {
  /** O erro inteiro (com a `requisicao` do server-client); `null` fecha. */
  erro: unknown
  /** "O lançamento não foi salvo". */
  titulo: string
  /** De onde veio, em palavras ("Gravação do diário"). */
  origem: string
  /** Texto do cabeçalho; o padrão diz que o que foi preenchido continua no formulário. */
  aviso?: string
  onFechar: () => void
  /** Reenvia o mesmo pedido. */
  onTentarDeNovo?: () => void
}

/**
 * Erro ao gravar (padrão 11): a `MensagemErro` num `Modal` "… não foi salvo", e o que a pessoa
 * preencheu continua no formulário. Na recusa da trava de teste (padrão 12), troca título e
 * texto pelas props da `MensagemErro` — senão ela diria "peça ao seu gestor".
 */
export function ErroAoGravar({ erro, titulo, origem, aviso, onFechar, onTentarDeNovo }: Props) {
  const recusa = erro ? ehRecusaDeAmbienteDeTeste(erro) : null
  return (
    <Modal open={erro !== null && erro !== undefined} onOpenChange={(o) => !o && onFechar()}>
      <Modal.Content size="md">
        <Modal.Header>
          <Modal.Title>{titulo}</Modal.Title>
          <Modal.Description>
            {aviso ?? 'O que você preencheu continua no formulário. Veja o motivo abaixo.'}
          </Modal.Description>
        </Modal.Header>
        <Modal.Body>
          <MensagemErro
            erro={erro}
            origem={origem}
            {...(recusa ? { titulo: 'Ambiente de teste', descricao: recusa } : {})}
            onTentarDeNovo={onTentarDeNovo}
          />
        </Modal.Body>
      </Modal.Content>
    </Modal>
  )
}
