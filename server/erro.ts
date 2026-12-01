/** Erro que pode ser mostrado para a pessoa. */
export class Erro extends Error {
  constructor(public status: number, mensagem: string, public campo?: string) {
    super(mensagem);
  }
}
