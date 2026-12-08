
# EldenCripto: The Serious Game

Jogo de puzzle em que o jogador precisa usar criptografia para fugir de um castelo-servidor medieval-futurista.

## Sobre o projeto

EldenCripto é um *serious game*, ou seja, um jogo criado para ensinar enquanto diverte. Ele foi desenvolvido para a disciplina de [nome da disciplina], na [instituição], com o objetivo de reforçar os conceitos básicos de criptografia.

Em vez de perguntas e respostas, o jogador resolve puzzles. Ele gira uma roda de cifra, escaneia canais de comunicação, escolhe chaves e compara hashes. Cada puzzle exige que o conceito seja **aplicado**, não apenas lembrado.

O nome é uma homenagem ao jogo *Elden Ring*, que inspirou o clima sombrio e a dificuldade com consequência. Este projeto não tem ligação com a FromSoftware e não usa imagens, músicas ou textos do jogo original.

## História

O jogador é um agente secreto que invadiu o servidor da Hydra-Net, uma organização rival. O servidor funciona como um castelo futurista, cheio de torres de metal e símbolos que brilham. O agente copiou os planos secretos da organização para sabotar o mundo todo, mas foi descoberto.

O alarme tocou em silêncio, todas as saídas do subsolo foram trancadas e os guardas já estão descendo pelos corredores. Para escapar, o agente usa um pequeno computador de bolso, o Terminal-Grimório, e precisa passar por cinco barreiras de segurança até chegar ao heliporto, na superfície.

No início da partida, o jogador escolhe o nome do agente, e a história usa esse nome do começo ao fim.

## Como jogar

### Requisitos

- Um navegador (Chrome, Edge, Firefox, Safari ou similar).

### Música

A música começa desligada, porque os navegadores só liberam áudio depois que o usuário clica em algo. Para ouvir, clique no botão **Música** no canto inferior direito da tela.

## Regras do jogo

| Elemento | Como funciona |
|---|---|
| Integridade | Começa em 100%. Cada erro tira 25%. Ao chegar a 0%, o agente é capturado e o jogo termina. |
| Tempo | Cada fase tem um limite de tempo, mostrado na barra "Guardas se aproximam". Se ela zerar, o jogador perde 25% de integridade e o tempo da fase reinicia. |
| Dicas | Cada fase tem uma dica. Usá-la custa 10% de integridade. |
| Aprendizado | Ao vencer uma fase, o jogo mostra uma explicação curta do conceito. |
| Final | Ao vencer as cinco barreiras, o jogador recebe um título conforme a integridade que restou. |

**Títulos finais:**

- 75% ou mais: Lenda do Setor Zero
- De 50% a 74%: Cavaleiro Cifrador
- Menos de 50%: Sobrevivente por um fio

O jogador aguenta três erros. O quarto zera a integridade e encerra a partida.

## As cinco barreiras

| Fase | Nome | Conceito | O que o jogador faz | Tempo |
|---|---|---|---|---|
| 1 | A Roda de César | Cifra de César | Gira a roda até decifrar a mensagem e confirma a decifração | 120 s |
| 2 | A Comporta do Túnel | Criptografia simétrica | Escaneia os canais, envia a chave pelo canal seguro e digita a chave na trava | 100 s |
| 3 | O Pedido ao Elevador | Criptografia assimétrica (envio) | Escolhe qual chave pode ser transmitida em canais vigiados | 90 s |
| 4 | O Elevador Selado | Criptografia assimétrica (abertura) | Consulta o registro de pares e abre o pacote com a chave privada correta | 80 s |
| 5 | O Portão do Heliporto | Função hash | Compara hashes de três ordens, aprova as íntegras e descarta a adulterada | 110 s |

### Detalhes de cada fase

**Fase 1: A Roda de César.** O jogador intercepta uma mensagem cifrada dos guardas. A roda mostra dois alfabetos alinhados, e o texto decifrado aparece em tempo real. Quando a mensagem fizer sentido, é preciso clicar em **Confirmar decifração**. Confirmar um texto errado custa integridade.

**Fase 2: A Comporta do Túnel.** A comporta só abre com a chave DELTA99, que precisa ser enviada ao Agente K. Há três canais, e alguns têm espiões. O jogador pode escanear cada canal antes de enviar. Depois do envio seguro, ele digita a mesma chave na trava.

**Fase 3: O Pedido ao Elevador.** Todos os canais estão vigiados. O jogador tem três chaves no chaveiro e precisa decidir qual delas pode ser mostrada a todos sem risco.

**Fase 4: O Elevador Selado.** Chega um pacote trancado com uma chave pública. O jogador consulta o registro de pares de chaves e escolhe a chave privada que corresponde a ela. Há uma chave privada de outro par como armadilha.

**Fase 5: O Portão do Heliporto.** Três ordens chegam com o hash original e o hash calculado do texto recebido. O jogador precisa aprovar as ordens íntegras e descartar a que foi alterada no caminho.

<details>
<summary>Spoiler: soluções das fases (clique para abrir)</summary>

| Fase | Solução |
|---|---|
| 1 | Deslocamento 7. A mensagem é "OS GUARDAS SAEM A MEIA NOITE". |
| 2 | Enviar pelo Canal Beta e digitar DELTA99 na trava. |
| 3 | Transmitir a chave pública (PUB-88A). |
| 4 | Usar a chave privada PRIV-99X, que é o par de PUB-88A. |
| 5 | Aprovar as ordens 1 e 3 e descartar a ordem 2. |

</details>

## Conceitos de criptografia abordados

**Cifra de César.** Cifra de substituição em que cada letra é trocada por outra, deslocada um número fixo de posições no alfabeto. Esse número é a chave. Como existem apenas 25 chaves possíveis, ela é facilmente quebrada testando todas (força bruta).

**Criptografia simétrica.** Usa a mesma chave para cifrar e decifrar. É rápida, mas tem um problema: como entregar a chave ao destinatário sem que ninguém a copie no caminho.

**Criptografia assimétrica.** Usa um par de chaves. A chave pública pode ser divulgada a qualquer pessoa e serve para cifrar. A chave privada fica guardada com o dono e é a única que decifra o que foi cifrado com a sua pública. Isso resolve o problema de entrega da chave, porque o segredo nunca precisa circular.

**Função hash.** Gera uma "impressão digital" de um texto. Se qualquer caractere mudar, o hash muda por completo. Por isso, o hash serve para verificar a **integridade** de uma mensagem, ou seja, para descobrir se ela foi alterada. O hash não é uma forma de esconder o texto, e não dá para voltar do hash ao texto original.

## Objetivos educacionais

Ao final do jogo, espera-se que o jogador consiga:

- Explicar como funciona a Cifra de César e por que ela é fraca.
- Diferenciar criptografia simétrica de assimétrica.
- Explicar por que a distribuição da chave é o principal problema da criptografia simétrica.
- Identificar qual chave de um par pode ser divulgada e qual deve ser mantida em segredo.
- Saber qual chave abre uma mensagem trancada com uma chave pública.
- Entender que o hash serve para verificar integridade, e não para esconder informação.

## Características

- Ambientação medieval-futurista, com castelo-servidor e símbolos luminosos.
- História personalizada com o nome escolhido pelo jogador.
- Puzzles de investigação, sem perguntas de múltipla escolha.
- Pressão de tempo e sistema de integridade.
- Dicas que custam pontos, para incentivar o raciocínio antes de pedir ajuda.
- Painel lateral permanente (Grimório de Protocolos) com o resumo da teoria.
- Armadilhas que mostram erros comuns, como enviar a chave privada.
- Música medieval e efeitos sonoros criados pelo próprio navegador.
- Layout que se adapta a computador e celular.
- Um único arquivo HTML, sem instalação.

## Controles e interface

**Controles (mouse ou toque):**

- Clicar ou tocar nos botões para escolher canais, chaves e ações.
- Controle deslizante e botões de avanço e retorno para girar a roda de César.
- Campo de texto para o nome do agente e para a chave da fase 2.
- Botão para ligar ou desligar a música.
- Teclado: as teclas Tab e Enter também acionam os botões.

**Telas do jogo:**

- Tela inicial, com título e campo para o nome do agente.
- Prólogo, com a história de abertura.
- Tela de jogo, com a fase atual, a barra de integridade, a barra de guardas, a área do puzzle, o feedback e o Grimório de Protocolos.
- Tela final de vitória, com o título conquistado.
- Tela final de derrota, com a opção de jogar de novo.

## Tecnologias utilizadas

- HTML5
- CSS3
- JavaScript (sem frameworks e sem bibliotecas externas)
- Web Audio API, para gerar a música e os efeitos sonoros no navegador

## Estrutura do repositório

```
.
├── index.html    # O jogo completo (HTML, CSS e JavaScript)
├── README.md     # Este documento
└── docs/         # GDD
```

## Melhorias futuras

- Cifra de Vigenère como nova fase.
- Implementação didática de RSA com números pequenos.
- Mais fases e níveis de dificuldade (fácil, médio e difícil).
- Ranking de jogadores.
- Arte própria e animações.
- Opção de ajustar o tempo das fases.

## Documentação do projeto

- GDD (Game Design Document)

## Equipe

- Enzo Vitor de Lima Maciel 
- Lucas Quaresma Sadala

Professor responsável: Pedro Girotto

## Créditos

- Inspiração de ambientação e dificuldade: *Elden Ring* (FromSoftware). Este projeto é uma homenagem e não tem ligação oficial com a empresa.
- Música, efeitos sonoros, arte e textos criados para este projeto.