# FPV Website

[English](README.md) · **Português**

**▶ Comece aqui: https://kschiavo-beep.github.io/fpv-minhocao/** · [Minhocão](https://kschiavo-beep.github.io/fpv-minhocao/minhocao.html) · [Paulista](https://kschiavo-beep.github.io/fpv-minhocao/paulista.html) · [Guia dos sticks](https://kschiavo-beep.github.io/fpv-minhocao/controls.html)

Um simulador de drone FPV no Minhocão (Elevado Presidente João Goulart), em São Paulo, refeito como uma cidade low-poly
com cara de Nintendo 64 a partir do levantamento LiDAR público da Prefeitura. Voe por baixo do viaduto, entre os prédios,
passe por murais inventados nas empenas e estoure todos os balões.

Roda no navegador (three.js). Teclado, mouse ou um rádio de verdade (gamepad USB, como um controle de FPV), com rates no
estilo Betaflight e calibração.

![Antes e depois: malha do LiDAR e cena low-poly](docs/before-after.jpg)
![Debaixo do viaduto](docs/under-the-viaduct.jpg)

## Controles

A interface do simulador é em inglês.

| Tecla | O que faz |
| --- | --- |
| Subir o throttle | decola |
| `V` | troca a visualização: low-poly / malha / pontos / malha + pontos |
| `T` | inclinação da câmera, em passos |
| `M` | mapa: clique e arraste para escolher o ponto de partida |
| `H` | ponto de partida aqui |
| `R` | recomeça · `Space` pausa |
| Painel **Radio** | escolhe o controle, calibra sticks e eixo da câmera (relativo, absoluto ou em passos) |
| Painel **Settings** | rates, texturas (N64 suave / pixel), chão de fora, balões (refazer / refazer sozinho) |

Acerte os 150 balões para ganhar um prêmio.

## Manual: voar no iPad com um rádio que ele não reconhece (ponte por Wi-Fi)

Alguns rádios funcionam no computador, mas não no iPad. A ponte usa o computador para ler o rádio e manda os sticks para o
iPad por Wi-Fi. Testada com um DJI FPV Remote Controller 3, um PC com Windows e um iPad M3.

**Você precisa de:** o rádio, um cabo USB de dados, um computador com Chrome e o iPad no mesmo Wi-Fi (não numa rede de
convidados).

1. **Computador:** ligue o rádio, conecte o cabo e abra a
   [página da ponte](https://kschiavo-beep.github.io/fpv-minhocao/bridge.html) no Chrome. Mexa um stick: as barras devem se
   mover. A página mostra um código de 8 caracteres.
2. **iPad:** abra o [Minhocão](https://kschiavo-beep.github.io/fpv-minhocao/minhocao.html) ou a
   [Paulista](https://kschiavo-beep.github.io/fpv-minhocao/paulista.html) e toque em **Radio**.
3. Em **Wi-Fi bridge**, digite o código e toque em **Connect**.
4. Toque em **Done**, suba o throttle e voe. Deixe a janela da ponte visível no computador.

| Problema | O que fazer |
| --- | --- |
| As barras não aparecem na página da ponte | mexa um stick; troque o cabo (precisa passar dados) ou a porta USB |
| "Code not found" | cada código vale uma vez: digite o que está no computador agora |
| "No answer" | ponha os dois aparelhos no mesmo Wi-Fi, fora da rede de convidados |
| "No signal from the computer" | traga a janela da ponte de volta para a frente |
| Sticks trocados ou invertidos | **Radio** > **Wizard** > **Start** |
| O throttle não chega a 100% | **Radio** > **Record endpoints**, gire os dois sticks até o fim e aperte de novo |
| Trocou de mapa ou recarregou a página | conecte de novo com o código novo |

Se o sinal parar por meio segundo, o simulador age como se o rádio tivesse sido desconectado (throttle em zero).

**Privacidade:** as duas páginas se encontram pelo servidor público do PeerJS e depois conversam direto, por um canal WebRTC
criptografado, sem retransmissão. Só passam posições de sticks e botões. O servidor do PeerJS e um servidor STUN do Google
veem o seu IP público. Código: `bridge.html` (computador) e `bridge.js` (simulador).

## Multiplayer: voo livre com amigos

Em qualquer mapa, toque em **Multiplayer** e em **Host a room**, e mande o código ou o link. Até 8 drones por sala, todos no
mesmo mapa, com rastro e nome. Sem colisão, e cada um estoura os seus próprios balões.

Não há servidor do jogo: o navegador do host repassa as posições, então a sala acaba quando ele sai. O servidor público do
PeerJS apresenta os aparelhos, sem retransmissão, e algumas redes (como dados móveis) podem bloquear a ligação direta. O host
pode ver o IP de todos, e todos podem ver o do host, então jogue com quem você confia. Código: `mp.js`.

## Segundo mapa: Réveillon na Paulista

**▶ Jogar: https://kschiavo-beep.github.io/fpv-minhocao/paulista.html** (ou o botão de mapa no alto, à direita)

A virada do ano na Avenida Paulista, à noite, no mesmo estilo low-poly: um cânion de torres iluminadas, um palco com
painéis de LED e holofotes, 9.000 pessoas na frente e fogos subindo por trás do palco, uns acima dos prédios e outros na
altura das coberturas. Aqui não há balões.

Este mapa não usa LiDAR: os prédios são contornos do OpenStreetMap em forma de caixas, e a avenida, a ciclovia, o palco e o
público foram desenhados à mão a partir de fotos de referência de 2023 e 2025, fora de escala. O mundo é 2x maior que o real (gravidade, empuxo e arrasto acompanham) e as
torres são ainda mais altas. Scripts em `pipeline/paulista/`.

![Murais em oito estilos](docs/murals.jpg)
![Balões e confete](docs/balloons.jpg)

## Como foi feito

`pipeline/` guarda os passos em Python e JavaScript, numerados em ordem (veja `pipeline/README.md`):

- **LiDAR** (PMSP, blocos `MDS_color`, EPSG:31983) recortado ao longo do viaduto e classificado: rua, calçadas, tabuleiro do
  viaduto, prédios e árvores.
- Cruzado com **OpenStreetMap** e **GeoSampa** (calçadas, alturas dos prédios, árvores, quadras).
- **Cena low-poly**: prédios e viaduto endireitados ("licença poética"), pilares com espaço para voar entre eles, texturas
  procedurais de 64 px, copas de árvores e colisão com o tabuleiro, os pilares e as copas.
- **Cores das fachadas** tiradas de fotos de rua do **Mapillary** (token da API lido da variável de ambiente
  `MAPILLARY_TOKEN`, nunca gravado).
- **Murais**: as empenas ganham pinturas brasileiras inventadas em oito estilos (N64, risografia, linogravura, neon,
  lambe-lambe, azulejo, op-art, pop). Uma parede traz um retrato em homenagem a Elis Regina, feito com IA de imagem.
- Musiquinha da vitória: chiptune original feito em código (`pipeline/75_victory_jingle.py`).

O LiDAR bruto, as imagens do Mapillary e os arquivos intermediários (~1 GB) não estão no repositório; os scripts baixam e
refazem tudo.

## Créditos e licenças

- Dados do mapa: levantamento LiDAR da Prefeitura de São Paulo (PMSP) e GeoSampa · © colaboradores do OpenStreetMap (ODbL).
- Cores das fachadas derivadas de imagens do Mapillary (CC-BY-SA 4.0).
- As pinturas das paredes são inventadas. A ilustração em homenagem a Elis Regina foi feita com IA de imagem.
- Motor 3D: three.js (MIT).
