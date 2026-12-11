# Horda

Jogo de sobrevivência para Android: você enfrenta hordas de monstros, as armas atacam
sozinhas, e a cada nível você escolhe uma melhoria. Quanto mais tempo sobrevive e mais
monstros derruba, mais pontos ganha para **subir de rank** (Bronze → Prata → Ouro →
Platina → Diamante → Mestre → Lenda).

## Como baixar e instalar

1. Abra a página **Releases** deste repositório no celular (link à direita, ou `/releases`).
2. Na versão mais recente, toque em **Horda.apk** para baixar.
3. Abra o arquivo baixado. Na primeira vez o Android pede para permitir
   "instalar apps desconhecidos": permita para o navegador ou o gerenciador de arquivos.
4. Novas versões instalam por cima da antiga, sem perder o rank.

## Como jogar

- Arraste o dedo em qualquer lugar da tela para andar (joystick virtual).
- As armas atacam sozinhas. Pegue os cristais para ganhar experiência.
- A cada nível escolha uma arma nova, uma melhoria de arma ou um item passivo.
- A cada 1 minuto vem um **cerco**; a cada 3 minutos surge um **chefe** que solta um baú.
- Use **Compartilhar** para mandar seu rank no grupo e desafiar os amigos.

### Pontuação

`abates × 10 + segundos × 5 + nível × 40 + chefes × 1500`. A pontuação de cada partida
se soma ao total, que define o rank.

## Como o projeto está organizado

| Caminho | O que é |
|---|---|
| `app/src/main/assets/www/` | O jogo em si (HTML + JavaScript, `game.js`) |
| `app/src/main/java/.../MainActivity.java` | App Android que abre o jogo em tela cheia |
| `.github/workflows/gerar-apk.yml` | Gera o APK automaticamente a cada atualização |

Para testar no computador, basta abrir `app/src/main/assets/www/index.html` no navegador
(use o mouse ou as setas/WASD).

> Observação: a chave de assinatura (`app/horda.keystore`) fica no repositório por
> simplicidade, para todos poderem atualizar o jogo sem perder o progresso. Ela serve
> apenas para este jogo. Antes de publicar na Play Store, troque-a por uma chave privada.
