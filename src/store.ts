import type { LiveAdjust } from './lib/media';
import { create } from 'zustand';
import type { LinkQuality, LiveSurface } from './lib/media';
import type { RoomPeek } from './lib/fixedPeek';
import { listFixedRooms } from './lib/fixedRooms';
import type { SavedRoom } from './lib/hub';
import type { Knock, Listing } from './lib/lobby';
import type { ChatMessage, LiveInfo, RoomState } from './lib/protocol';
import type { EndReason } from './lib/session';
import { loadLiveVolumes, loadPen, loadProfile, loadSettings, loadUiPrefs, loadVolumes, type PenPrefs, type Profile, type Settings } from './lib/storage';

export type FxTool = 'laser' | 'pencil' | 'eraser';
export type SettingsTab = 'perfil' | 'planeta' | 'voz' | 'live' | 'atalhos' | 'rede' | 'sobre';

export type Modal =
  | { kind: 'settings'; tab?: SettingsTab }
  | { kind: 'invite' }
  | { kind: 'live' }
  | { kind: 'leave' }
  | { kind: 'room' }
  | { kind: 'image'; src: string; name: string }
  | { kind: 'confirm'; title: string; body: string; confirm: string; danger?: boolean; action: () => void };

export interface Transfer {
  received: number;
  size: number;
  /** retrying: a conexão caiu e está voltando (continua de onde parou). */
  status: 'downloading' | 'retrying' | 'done' | 'error';
  /** gone: quem mandou saiu ou o arquivo não existe mais; lost: a conexão caiu de vez; disk: não deu para gravar no disco. */
  reason?: 'gone' | 'lost' | 'disk';
  /** Bytes por segundo. */
  speed?: number;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

/** handoff: a aba entregou o convite para o app instalado. */
export type Phase = 'landing' | 'connecting' | 'room' | 'ended' | 'handoff';

export interface AppState {
  profile: Profile;
  settings: Settings;
  phase: Phase;
  connectingText: string;
  landingError: string | null;
  inviteCode: string | null;
  handoff: { code: string; status: 'opening' | 'opened' | 'failed' } | null;
  ended: { reason: EndReason; roomName: string; code: string } | null;
  toasts: Toast[];
  modal: Modal | null;
  /** Volume da voz de cada pessoa (por perfil). */
  volumes: Record<string, number>;
  /** Volume da live de cada pessoa (por perfil), separado da voz. */
  liveVolumes: Record<string, number>;

  // sala
  code: string | null;
  room: RoomState | null;
  meId: string | null;
  isHost: boolean;
  net: 'connected' | 'reconnecting';
  netDetail: string;
  /** Mensagens do chat da sala. */
  messages: ChatMessage[];
  /** Quem está digitando: id → até quando. */
  typing: Record<string, number>;
  speaking: Record<string, boolean>;
  /** Ping e perda de pacotes da voz de cada pessoa. */
  quality: Record<string, LinkQuality>;
  /** Fotos de perfil de quem está na sala. */
  avatars: Record<string, string>;
  /** Mensagem que estou respondendo (id). */
  replyTo: string | null;
  /** Arquivos que estou baixando: fileId → andamento. */
  transfers: Record<string, Transfer>;

  // mídia local
  inCall: boolean;
  joiningVoice: boolean;
  micOn: boolean;
  deafened: boolean;
  /** Pressionar para falar: a tecla está pressionada. */
  pttDown: boolean;
  cameraOn: boolean;
  live: LiveInfo | null;
  /** Minha live saindo abaixo da qualidade escolhida (alívio ou muita gente assistindo). */
  liveAdjust: LiveAdjust | null;
  /** Estou gravando a chamada. */
  recording: { since: number; video: boolean } | null;
  liveSurface: LiveSurface | null;
  localCamera: MediaStream | null;
  localScreen: MediaStream | null;
  voiceStreams: Record<string, MediaStream>;
  liveStreams: Record<string, MediaStream>;
  watching: Record<string, true>;
  /** Lives silenciadas só para mim (sem mexer no volume salvo). */
  liveMutes: Record<string, boolean>;

  // interface
  chatOpen: boolean;
  peopleOpen: boolean;
  unread: number;
  mentions: number;
  /** O que está grande no centro: 'live:<id>' ou 'cam:<id>' (null = a live que estiver no ar). */
  focus: string | null;
  /** Faixa de planetas embaixo da live escondida. */
  orbitHidden: boolean;
  /** Como a órbita aparece: 3D, 2D ou em anéis parados (guardado como 'line'). */
  /** Barra de laser/lápis da live minimizada. */
  fxBarHidden: boolean;
  /** Onde a barra de ferramentas foi arrastada (null = embaixo, no meio). */
  fxBarPos: { x: number; y: number } | null;
  localMutes: Record<string, boolean>;
  audioBlocked: boolean;
  memberCard: { memberId: string; x: number; y: number } | null;
  /** Ferramenta sobre a live: laser aponta, lápis desenha, borracha apaga um pedaço. */
  tool: FxTool | null;
  /** Desfazer/refazer: quantos passos meus dá para desfazer e refazer em cada live. */
  fxSteps: Record<string, { undo: number; redo: number }>;
  /** A live cuja barra de ferramentas está à mostra (alvo do Ctrl+Z / Ctrl+Y). */
  fxTarget: string | null;
  /** Cor, tamanho e estilo do pincel e tamanho da borracha. */
  pen: PenPrefs;
  /** Largura do chat em px (null = padrão). */
  chatWidth: number | null;
  /** Largura da lista de pessoas em px (null = padrão). */
  peopleWidth: number | null;
  /** Lista de pessoas minimizada (no computador). */
  peopleHidden: boolean;
  /** Saiu uma versão nova do Órbita. */
  updateReady: boolean;
  /** Lista de órbitas abertas (do ponto de encontro). */
  lobbyRooms: Listing[];
  lobbyOnline: boolean;
  /** Versão da extensão de atalhos, se estiver instalada. */
  extension: string | null;
  /** Órbitas fixas guardadas neste navegador. */
  fixedRooms: SavedRoom[];
  /** Quem está em cada órbita fixa agora (código → espiada; ausente = conferindo). */
  fixedPeek: Record<string, RoomPeek>;
  /** Meu pedido para entrar numa órbita da lista. */
  knocking: { listingId: string; roomName: string } | null;
  /** (host) Pedidos para entrar na minha órbita. */
  knocks: Array<Knock & { at: number }>;
  /** Já fechei a dica da janela flutuante nesta live. */
  floatTipClosed: boolean;
  /** Mostrar a prévia da minha live mesmo transmitindo a tela inteira (espelho infinito). */
  ownPreview: boolean;
  /** Janela flutuante (sempre por cima) com a prévia da live e os efeitos. */
  floating: boolean;
}

const roomDefaults = () => ({
  code: null,
  room: null,
  meId: null,
  isHost: false,
  net: 'connected' as const,
  netDetail: '',
  messages: [],
  typing: {},
  speaking: {},
  quality: {},
  avatars: {},
  replyTo: null,
  transfers: {},
  inCall: false,
  joiningVoice: false,
  micOn: true,
  deafened: false,
  pttDown: false,
  cameraOn: false,
  live: null,
  liveAdjust: null,
  recording: null,
  liveSurface: null,
  localCamera: null,
  localScreen: null,
  voiceStreams: {},
  liveStreams: {},
  watching: {},
  liveMutes: {},
  peopleOpen: false,
  unread: 0,
  mentions: 0,
  focus: null,
  localMutes: {},
  audioBlocked: false,
  memberCard: null,
  tool: null,
  fxSteps: {},
  fxTarget: null,
  floatTipClosed: false,
  ownPreview: false,
  floating: false,
  knocks: [],
  modal: null,
});

export const useApp = create<AppState>()(() => ({
  profile: loadProfile(),
  settings: loadSettings(),
  phase: 'landing',
  connectingText: '',
  landingError: null,
  inviteCode: null,
  handoff: null,
  ended: null,
  toasts: [],
  volumes: loadVolumes(),
  liveVolumes: loadLiveVolumes(),
  chatOpen: loadUiPrefs().chatOpen,
  chatWidth: loadUiPrefs().chatWidth,
  peopleWidth: loadUiPrefs().peopleWidth,
  peopleHidden: loadUiPrefs().peopleHidden,
  orbitHidden: loadUiPrefs().orbitHidden,
  fxBarHidden: loadUiPrefs().fxBarHidden,
  fxBarPos: loadUiPrefs().fxBarPos,
  pen: loadPen(),
  updateReady: false,
  lobbyRooms: [],
  lobbyOnline: false,
  extension: null,
  fixedRooms: listFixedRooms(),
  fixedPeek: {},
  knocking: null,
  ...roomDefaults(),
}));

export const getApp = useApp.getState;
export const setApp = useApp.setState;
export const resetRoomState = () => setApp(roomDefaults());

/** O chat de texto e a chamada da sala (cada sala tem um de cada). */
export const textChannelOf = (room: RoomState | null) => room?.channels.find((c) => c.type === 'text') ?? null;
export const voiceChannelOf = (room: RoomState | null) => room?.channels.find((c) => c.type === 'voice') ?? null;

let toastId = 0;
export function toast(text: string, tone: Toast['tone'] = 'info', ms = 3_800) {
  const id = ++toastId;
  setApp((s) => ({ toasts: [...s.toasts, { id, text, tone }].slice(-4) }));
  window.setTimeout(() => setApp((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ms);
}
