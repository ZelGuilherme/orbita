import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import {
  ChevronUp,
  Crown,
  Eye,
  HeadphoneOff,
  Headphones,
  LoaderCircle,
  Maximize,
  MessageSquare,
  Minimize,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  PictureInPicture2,
  Radio,
  Scissors,
  ScreenShare,
  Settings2,
  Square,
  SquareArrowOutUpRight,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  joinCall,
  leaveCall,
  openLive,
  saveClip,
  setOrbitHidden,
  setPeopleHidden,
  showCamera,
  setLiveVolume,
  stopLive,
  toggleCamera,
  toggleChat,
  toggleDeafen,
  toggleLiveMute,
  toggleMic,
  unwatchLive,
  watchLive,
} from '../controller';
import { baseId } from '../lib/hub';
import { comboLabel } from '../lib/keybinds';
import { LIVE_PRESETS } from '../lib/media';
import { MAX_VOLUME, VOLUME_STEP, volumeLabel } from '../lib/playback';
import type { Member, RoomState } from '../lib/protocol';
import { getApp, setApp, useApp, voiceChannelOf } from '../store';

const getAppTool = () => getApp().tool;
import { canFloat, openFloating } from './Floating';
import { FxBar, FxLayer } from './LiveFx';
import { openMemberCard } from './MemberCard';
import { Planet } from './Planet';
import { ClipButton, RecordButton, RecordingNotice } from './Capture';
import { OrbitRings } from './OrbitViews';
import { SoundButton } from './SoundPanel';
import { ZoomStage } from './ZoomStage';
import { cx, IconButton, VideoEl } from './ui';

const EMPTY: Member[] = [];

/** A órbita do centro: host no meio e todo mundo parado em anéis em volta. */
const OrbitView = OrbitRings;

/** O que fica grande no centro: a escolhida (live ou câmera) ou, sem escolha, a live no ar. */
function featuredOf(members: Member[], focus: string | null, meId: string | null): TileSpec | null {
  if (focus) {
    const split = focus.indexOf(':');
    const kind = focus.slice(0, split);
    const id = focus.slice(split + 1);
    const m = members.find((x) => x.id === id);
    if (m && kind === 'live' && m.live) return { id: focus, kind: 'live', member: m };
    if (m && kind === 'cam' && m.cameraOn) return { id: focus, kind: 'cam', member: m };
  }
  // a live dos outros tem preferência sobre a minha
  const live = members.find((m) => m.live && m.id !== meId) ?? members.find((m) => m.live);
  return live ? { id: `live:${live.id}`, kind: 'live', member: live } : null;
}

export function CallView() {
  const room = useApp((s) => s.room);
  const inCall = useApp((s) => s.inCall);
  const joining = useApp((s) => s.joiningVoice);
  const focus = useApp((s) => s.focus);
  const meId = useApp((s) => s.meId);
  const orbitHidden = useApp((s) => s.orbitHidden);
  if (!room) return null;
  const callId = voiceChannelOf(room)?.id;
  const members = room.members.filter((m) => !!callId && m.voiceChannelId === callId);
  const featured = featuredOf(members, focus, meId);

  // clicar num planeta: live abre a live, câmera abre a câmera; senão, o cartão da pessoa
  const pick = (member: Member, anchor: Element) => {
    if (member.live) openLive(member.id);
    else if (member.cameraOn) showCamera(member.id);
    else openMemberCard(member.id, anchor);
  };

  return (
    <section className="call">
      <StageHeader room={room} count={members.length} />
      <RecordingNotice members={members} />
      <div className={cx('call__stage', featured && 'is-featured')}>
        {featured ? (
          <div className={cx('stage-featured', orbitHidden && 'is-orbit-hidden')}>
            <div className="stage-featured__main">
              <Tile key={featured.id} spec={featured} big />
            </div>
            {orbitHidden ? (
              <button type="button" className="orbit-strip__show" aria-label="Mostrar planetas" data-tip={`Mostrar planetas (${members.length})`} onClick={() => setOrbitHidden(false)}>
                <ChevronUp size={13} />
              </button>
            ) : (
              <div className="orbit-strip">
                <OrbitView members={members} room={room} onPick={pick} compact />
              </div>
            )}
          </div>
        ) : (
          <OrbitView members={members} room={room} onPick={pick} />
        )}
      </div>
      {inCall ? (
        <CallControls />
      ) : (
        <div className="call__join">
          <button type="button" className="btn btn--primary btn--lg" disabled={joining} onClick={() => void joinCall()}>
            {joining ? <LoaderCircle size={18} className="spin" /> : <Phone size={18} />} Entrar na chamada
          </button>
          <span className="call__join-hint">Dá para conversar no chat e assistir lives sem entrar na chamada.</span>
        </div>
      )}
    </section>
  );
}

function StageHeader({ room, count }: { room: RoomState; count: number }) {
  const chatOpen = useApp((s) => s.chatOpen);
  const unread = useApp((s) => s.unread);
  const mentions = useApp((s) => s.mentions);
  return (
    <header className="stage-header">
      <button
        type="button"
        className="stage-header__people"
        aria-label="Pessoas na órbita"
        title="Mostrar a lista de pessoas"
        // no computador a lista volta para a esquerda; no celular abre a gaveta
        onClick={() => (window.matchMedia('(max-width: 1040px)').matches ? setApp({ peopleOpen: true }) : setPeopleHidden(false))}
      >
        <Users size={20} />
      </button>
      <div className="stage-header__title">
        <h1>
          <span className="stage-header__room">{room.name}</span>
          <span className="stage-header__call">Chamada</span>
        </h1>
        <span className="stage-header__sub">
          <Volume2 size={13} /> {count ? `${count} na chamada` : 'ninguém na chamada'}
        </span>
      </div>
      <div className="stage-header__tools">
        <IconButton label="Convidar" tipPos="bottom" onClick={() => setApp({ modal: { kind: 'invite' } })}>
          <UserPlus size={20} />
        </IconButton>
        <IconButton label={chatOpen ? 'Esconder o chat' : 'Mostrar o chat'} tipPos="bottom" active={chatOpen} onClick={toggleChat}>
          <MessageSquare size={20} />
          {!chatOpen && unread > 0 && <span className={cx('count-badge', mentions > 0 && 'is-mention')}>{mentions || (unread > 99 ? '99+' : unread)}</span>}
        </IconButton>
      </div>
    </header>
  );
}

// ───────────────────────── visão em órbita ─────────────────────────

interface TileSpec {
  id: string;
  kind: 'cam' | 'live';
  member: Member;
}

function Tile({ spec, big }: { spec: TileSpec; big?: boolean }) {
  const m = spec.member;
  const meId = useApp((s) => s.meId);
  const hostId = useApp((s) => s.room?.hostId);
  const members = useApp((s) => s.room?.members ?? EMPTY);
  const speaking = useApp((s) => !!s.speaking[m.id]);
  const voiceStream = useApp((s) => s.voiceStreams[m.id]);
  const liveStream = useApp((s) => s.liveStreams[m.id]);
  const localCamera = useApp((s) => s.localCamera);
  const localScreen = useApp((s) => s.localScreen);
  const liveSurface = useApp((s) => s.liveSurface);
  const ownPreview = useApp((s) => s.ownPreview);
  const watching = useApp((s) => !!s.watching[m.id]);
  const focus = useApp((s) => s.focus);
  const tool = useApp((s) => s.tool);
  const floatTipClosed = useApp((s) => s.floatTipClosed);
  const floating = useApp((s) => s.floating);
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isMe = m.id === meId;
  const muted = m.serverMuted || !m.micOn || m.deafened;

  let stream: MediaStream | null | undefined = null;
  if (spec.kind === 'cam') stream = m.cameraOn ? (isMe ? localCamera : voiceStream) : null;
  else stream = isMe ? localScreen : watching ? liveStream : null;
  const showVideo = !!stream && stream.getVideoTracks().length > 0;
  // transmitindo a tela inteira, a própria prévia mostraria a tela dentro da tela sem fim
  const hideOwn = isMe && spec.kind === 'live' && liveSurface === 'monitor' && !ownPreview;
  const ownSettings = hideOwn ? localScreen?.getVideoTracks()[0]?.getSettings() : undefined;
  const ownAspect = ownSettings?.width && ownSettings.height ? ownSettings.width / ownSettings.height : 16 / 9;
  const live = spec.kind === 'live' ? m.live : null;
  const effects = !!live && (live.effects || isMe);
  const isFullEarly = useFullscreen(ref);
  // as ferramentas (laser, lápis, borracha) só funcionam com a live em tela cheia
  const tileTool = isFullEarly && (!!big || focus === spec.id) ? tool : null;
  // saiu da tela cheia: a ferramenta desliga
  useEffect(() => {
    if (!isFullEarly && getAppTool()) setApp({ tool: null });
  }, [isFullEarly]);

  const clips = useApp((s) => s.settings.clips && s.inCall);
  const awake = useAwake(ref);
  const isFull = isFullEarly;

  // tela cheia: só a live (ou a câmera), sem os planetas
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void ref.current?.requestFullscreen?.().catch(() => {});
  };
  const fullscreenButton = (
    <IconButton label={isFull ? 'Sair da tela cheia' : 'Tela cheia'} tipPos="bottom" onClick={fullscreen}>
      {isFull ? <Minimize size={16} /> : <Maximize size={16} />}
    </IconButton>
  );
  const pip = () => {
    const video = videoRef.current;
    if (video && document.pictureInPictureEnabled) void video.requestPictureInPicture().catch(() => {});
  };

  return (
    <div
      ref={ref}
      className={cx(
        'tile',
        spec.kind === 'live' && 'tile--live',
        spec.kind === 'cam' && speaking && 'is-speaking',
        big && 'tile--big',
        awake && 'is-awake',
        isFull && 'is-full',
        !!tileTool && 'has-tool',
      )}
      onDoubleClick={fullscreen}
    >
      {hideOwn ? (
        <div className="own-live">
          <span>Você está transmitindo a tela inteira.</span>
          <small>A prévia fica escondida para não virar um espelho infinito. O laser e os desenhos aparecem aqui.</small>
          <button
            type="button"
            className="btn btn--sm"
            onClick={(e) => {
              e.stopPropagation();
              setApp({ ownPreview: true });
            }}
          >
            Mostrar prévia mesmo assim
          </button>
        </div>
      ) : showVideo && stream && live ? (
        // live: dá para aproximar e mover (só na minha tela); os desenhos acompanham o zoom
        <ZoomStage toolActive={effects && !!tileTool}>
          <VideoEl stream={stream} contain videoRef={videoRef} />
          {effects && <FxLayer streamerId={m.id} videoRef={videoRef} members={members} tool={tileTool} />}
        </ZoomStage>
      ) : showVideo && stream ? (
        <VideoEl stream={stream} mirror={spec.kind === 'cam' && isMe} contain={spec.kind === 'live'} videoRef={spec.kind === 'live' ? videoRef : undefined} />
      ) : spec.kind === 'cam' ? (
        <div className="tile__planet">
          <Planet memberId={m.id} name={m.name} color={m.color} size={big ? 128 : 76} speaking={speaking} host={m.id === hostId} />
        </div>
      ) : (
        <div className="live-placeholder">
          <Planet memberId={m.id} name={m.name} color={m.color} size={big ? 96 : 56} live />
          {watching ? (
            <span className="muted">
              <LoaderCircle size={16} className="spin" /> Conectando à live…
            </span>
          ) : (
            <button
              type="button"
              className="btn btn--live"
              onClick={(e) => {
                e.stopPropagation();
                watchLive(m.id);
                setApp({ focus: spec.id });
              }}
            >
              <Radio size={16} /> Assistir live
            </button>
          )}
        </div>
      )}

      {live && hideOwn && effects && <FxLayer streamerId={m.id} videoRef={videoRef} members={members} tool={tileTool} aspect={ownAspect} />}

      {/* em cima: quem é (esquerda) e os botões da live (direita) */}
      <div className="tile__top">
        <div className="tile__label">
          {m.id === hostId && <Crown size={13} className="gold" />}
          <span className="tile__name">
            {m.name}
            {isMe && ' (você)'}
          </span>
          {spec.kind === 'live' && <span className="live-badge">AO VIVO</span>}
          {isMe && live && <LiveAdjustBadge />}
          {live && (
            <span className="tile__viewers" title="Espectadores">
              <Eye size={13} /> {live.viewers}
            </span>
          )}
          {spec.kind === 'cam' && muted && <MicOff size={14} />}
        </div>

        {live && (
          <div className="tile__tools" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          {clips && (
            <IconButton label="Salvar clipe do último minuto" tipPos="bottom" onClick={() => void saveClip()}>
              <Scissors size={16} />
            </IconButton>
          )}
          {isMe && (
            <IconButton label="Opções da live" tipPos="bottom" onClick={() => setApp({ modal: { kind: 'live' } })}>
              <Settings2 size={16} />
            </IconButton>
          )}
          {isMe && canFloat() && (
            <IconButton label={floating ? 'Janela flutuante aberta' : 'Janela flutuante (sempre por cima)'} tipPos="bottom" active={floating} onClick={() => void openFloating()}>
              <SquareArrowOutUpRight size={16} />
            </IconButton>
          )}
          {showVideo && !isMe && (
            <IconButton label="Picture-in-picture" tipPos="bottom" onClick={pip}>
              <PictureInPicture2 size={16} />
            </IconButton>
          )}
          {fullscreenButton}
          {isMe ? (
            <IconButton label="Encerrar live" tipPos="bottom" className="is-danger" onClick={stopLive}>
              <Square size={15} />
            </IconButton>
          ) : (
            watching && (
              <IconButton label="Parar de assistir" tipPos="bottom" onClick={() => unwatchLive(m.id)}>
                <X size={16} />
              </IconButton>
            )
          )}
          </div>
        )}

        {spec.kind === 'cam' && (
          <div className="tile__tools" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
            {fullscreenButton}
            <IconButton label="Fechar a câmera (voltar para a órbita)" tipPos="bottom" onClick={() => showCamera(null)}>
              <X size={16} />
            </IconButton>
          </div>
        )}
      </div>

      {/* embaixo, à esquerda: o meu microfone e fone, e o volume da live */}
      {(live || spec.kind === 'cam') && (
        <div className="tile__self" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          <QuickToggles />
          {live && !isMe && watching && <LiveVolume member={m} />}
        </div>
      )}

      {live && showVideo && effects && isFull && (!isMe || floatTipClosed || floating || !canFloat()) && <FxBar streamerId={m.id} />}
      {live && isMe && !floatTipClosed && !floating && canFloat() && (
        <div className="float-tip" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          <span>Veja o laser e os desenhos por cima do jogo</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => void openFloating()}>
            <SquareArrowOutUpRight size={14} /> Abrir janela flutuante
          </button>
          <IconButton label="Fechar dica" onClick={() => setApp({ floatTipClosed: true })}>
            <X size={15} />
          </IconButton>
        </div>
      )}
    </div>
  );
}

/** Na minha live: a qualidade que está saindo, quando está abaixo da escolhida, e por quê. */
function LiveAdjustBadge() {
  const adjust = useApp((s) => s.liveAdjust);
  if (!adjust) return null;
  const why = [adjust.overloaded && 'seu computador estava sobrecarregado', adjust.crowd && '3 ou mais pessoas assistindo'].filter(Boolean).join(' e ');
  return (
    <span className="live-adjust" title={`A live baixou para ${LIVE_PRESETS[adjust.quality].label} porque ${why}. Volta sozinha quando folgar.`}>
      {LIVE_PRESETS[adjust.quality].label}
    </span>
  );
}

/** Volume da live (separado do volume da voz da pessoa). */
function LiveVolume({ member }: { member: Member }) {
  const volume = useApp((s) => s.liveVolumes[baseId(member.id)] ?? 100);
  const muted = useApp((s) => !!s.liveMutes[member.id]);
  const hasAudio = !!member.live?.audio;
  const value = muted ? 0 : volume;
  if (!hasAudio) {
    return (
      <span className="live-volume is-disabled" data-tip="Esta live está sem som" data-tip-pos="bottom">
        <VolumeX size={16} />
      </span>
    );
  }
  return (
    <div className="live-volume">
      <button type="button" className="icon-btn" aria-label={value === 0 ? 'Ativar o som da live' : 'Silenciar a live'} onClick={() => toggleLiveMute(member.id)}>
        {value === 0 ? <VolumeX size={16} /> : value < MAX_VOLUME / 2 ? <Volume1 size={16} /> : <Volume2 size={16} />}
      </button>
      <input
        type="range"
        min={0}
        max={MAX_VOLUME}
        step={VOLUME_STEP}
        value={value}
        aria-label="Volume da live"
        style={{ '--fill': `${(value / MAX_VOLUME) * 100}%` } as CSSProperties}
        onChange={(e) => setLiveVolume(member.id, Number(e.target.value))}
      />
      <span className="live-volume__value">{volumeLabel(value)}</span>
    </div>
  );
}

/** Quanto tempo o mouse parado esconde os botões da live (no toque, um pouco mais). */
const IDLE_MS = 2_000;
const IDLE_TOUCH_MS = 3_000;
/** Com o mouse em cima de algum destes, os botões não somem. */
const HOLD = '.tile__tools:hover, .tile__self:hover, .tile__label:hover, .fx-bar:hover';

/** Nos testes (só em desenvolvimento), os botões podem ficar sempre à mostra. */
function alwaysAwake(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return localStorage.getItem('orbita.idle') === 'off';
  } catch {
    return false;
  }
}

/**
 * Os botões e as informações da live aparecem quando o mouse se mexe em cima dela e somem
 * depois de uns segundos parado (ou quando o mouse sai). No toque, um toque mostra.
 */
function useAwake(ref: RefObject<HTMLDivElement | null>) {
  const [awake, setAwake] = useState(alwaysAwake);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer = 0;
    const sleep = () => {
      if (alwaysAwake()) return;
      if (el.querySelector(HOLD)) timer = window.setTimeout(sleep, IDLE_MS);
      else setAwake(false);
    };
    const wake = (e: PointerEvent) => {
      setAwake(true);
      clearTimeout(timer);
      timer = window.setTimeout(sleep, e.pointerType === 'touch' ? IDLE_TOUCH_MS : IDLE_MS);
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || alwaysAwake()) return;
      clearTimeout(timer);
      setAwake(false);
    };
    el.addEventListener('pointermove', wake, true);
    el.addEventListener('pointerdown', wake, true);
    el.addEventListener('pointerleave', leave);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('pointermove', wake, true);
      el.removeEventListener('pointerdown', wake, true);
      el.removeEventListener('pointerleave', leave);
    };
  }, [ref]);
  return awake;
}

/** Este elemento está em tela cheia? (o botão vira "sair da tela cheia") */
function useFullscreen(ref: RefObject<HTMLDivElement | null>) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(!!ref.current && document.fullscreenElement === ref.current);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [ref]);
  return full;
}

/**
 * Microfone e áudio direto na live (ou câmera) em destaque: dá para mutar e desmutar sem sair
 * da tela cheia.
 */
function QuickToggles() {
  const inCall = useApp((s) => s.inCall);
  const micOn = useApp((s) => s.micOn);
  const deafened = useApp((s) => s.deafened);
  const serverMuted = useApp((s) => !!s.room?.members.find((m) => m.id === s.meId)?.serverMuted);
  if (!inCall) return null;
  const muted = !micOn || deafened || serverMuted;
  return (
    <>
      <IconButton
        label={serverMuted ? 'Silenciado pelo host' : muted ? 'Ativar microfone' : 'Silenciar microfone'}
        tipPos="bottom"
        className={cx('tile__toggle', muted && 'is-off')}
        onClick={toggleMic}
      >
        {muted ? <MicOff size={16} /> : <Mic size={16} />}
      </IconButton>
      <IconButton label={deafened ? 'Ativar áudio' : 'Ensurdecer'} tipPos="bottom" className={cx('tile__toggle', deafened && 'is-off')} onClick={toggleDeafen}>
        {deafened ? <HeadphoneOff size={16} /> : <Headphones size={16} />}
      </IconButton>
    </>
  );
}

// ───────────────────────── controles ─────────────────────────

function CallControls() {
  const micOn = useApp((s) => s.micOn);
  const deafened = useApp((s) => s.deafened);
  const cameraOn = useApp((s) => s.cameraOn);
  const live = useApp((s) => s.live);
  const ptt = useApp((s) => s.settings.voiceMode === 'ptt');
  const pttKey = useApp((s) => s.settings.keybinds.pushToTalk);
  const pttDown = useApp((s) => s.pttDown);
  const serverMuted = useApp((s) => !!s.room?.members.find((m) => m.id === s.meId)?.serverMuted);
  const muted = !micOn || deafened || serverMuted;
  const canShare = typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  const micTip = serverMuted
    ? 'Silenciado pelo host'
    : muted
      ? 'Ativar microfone'
      : ptt
        ? pttKey
          ? `Segure ${comboLabel(pttKey)} para falar`
          : 'Escolha a tecla de falar em Configurações › Atalhos'
        : 'Silenciar';
  return (
    <div className="call-controls">
      <div className="ctrl-group" role="group" aria-label="Chamada">
        <span className="ctrl-group__label">Chamada</span>
        <div className="ctrl-group__buttons">
          <button
            type="button"
            className={cx('ctrl', muted && 'is-off', ptt && !muted && pttDown && 'is-talking')}
            data-tip={micTip}
            aria-label={muted ? 'Ativar microfone' : 'Silenciar'}
            onClick={toggleMic}
          >
            {muted ? <MicOff /> : <Mic />}
            {ptt && !muted && <span className="ctrl__tag">{pttDown ? 'falando' : 'PTT'}</span>}
          </button>
          <button
            type="button"
            className={cx('ctrl', deafened && 'is-off')}
            data-tip={deafened ? 'Ativar áudio' : 'Ensurdecer'}
            aria-label={deafened ? 'Ativar áudio' : 'Ensurdecer'}
            onClick={toggleDeafen}
          >
            {deafened ? <HeadphoneOff /> : <Headphones />}
          </button>
          <button
            type="button"
            className={cx('ctrl', cameraOn && 'is-on')}
            data-tip={cameraOn ? 'Desligar câmera' : 'Ligar câmera'}
            aria-label={cameraOn ? 'Desligar câmera' : 'Ligar câmera'}
            onClick={() => void toggleCamera()}
          >
            {cameraOn ? <Video /> : <VideoOff />}
          </button>
          {live ? (
            <>
              <button type="button" className="ctrl is-live" data-tip="Opções da live" aria-label="Opções da live" onClick={() => setApp({ modal: { kind: 'live' } })}>
                <Settings2 />
                <span className="ctrl__tag ctrl__tag--live">AO VIVO</span>
              </button>
              <button type="button" className="ctrl ctrl--stop" data-tip="Encerrar live" aria-label="Encerrar live" onClick={stopLive}>
                <Square />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="ctrl"
              data-tip={!canShare ? 'Seu navegador não compartilha a tela' : 'Iniciar live'}
              aria-label="Iniciar live"
              disabled={!canShare}
              onClick={() => setApp({ modal: { kind: 'live' } })}
            >
              <ScreenShare />
            </button>
          )}
          <button type="button" className="ctrl ctrl--leave" data-tip="Sair da chamada" aria-label="Sair da chamada" onClick={() => leaveCall()}>
            <PhoneOff />
          </button>
        </div>
      </div>
      <div className="ctrl-sep" aria-hidden="true" />
      {/* extras: sons e efeitos de voz, gravação e clipe */}
      <div className="ctrl-group ctrl-group--extras" role="group" aria-label="Extras">
        <span className="ctrl-group__label">Extras</span>
        <div className="ctrl-group__buttons">
          <SoundButton />
          <RecordButton />
          <ClipButton />
        </div>
      </div>
    </div>
  );
}
