import { memo, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Pin,
  PinOff,
  HeadphoneOff,
  Headphones,
  TriangleAlert,
  Lock,
  LockOpen,
  LogOut,
  Power,
  Mic,
  MicOff,
  PanelLeftClose,
  Pencil,
  Settings,
  UserPlus,
  Radio,
  Video,
  X,
} from 'lucide-react';
import { copyInvite, openLive, requestEnd, requestLeave, setFixed, setListed, setLocked, setPeopleHidden, setPeopleWidth, toggleDeafen, toggleMic } from '../controller';
import { otherBuild } from '../lib/build';
import type { Member } from '../lib/protocol';
import { getApp, setApp, useApp, voiceChannelOf } from '../store';
import { openMemberCard } from './MemberCard';
import { OrbitLogo } from './OrbitLogo';
import { Planet } from './Planet';
import { SignalBars } from './SoundPanel';
import { cx, IconButton } from './ui';


const MIN_PEOPLE = 200;
const DEFAULT_PEOPLE = 256;
const clampPeople = (width: number) => Math.round(Math.max(MIN_PEOPLE, Math.min(width, Math.max(MIN_PEOPLE, Math.min(440, window.innerWidth / 3)))));

/**
 * Alça na borda direita da lista: arraste para mudar a largura (levando quase até a borda da
 * tela, ela minimiza); dois cliques voltam ao padrão. Setas do teclado também mudam.
 */
function PeopleResize() {
  const width = useApp((s) => s.peopleWidth);
  return (
    <div
      className="people__resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura da lista de pessoas"
      aria-valuenow={width ?? DEFAULT_PEOPLE}
      tabIndex={0}
      title="Arraste para mudar a largura (até a borda minimiza) · dois cliques voltam ao padrão"
      onPointerDown={(e) => {
        e.preventDefault();
        const handle = e.currentTarget;
        const start = getApp().peopleWidth;
        let collapse = false;
        handle.setPointerCapture(e.pointerId);
        handle.classList.add('is-dragging');
        const move = (ev: PointerEvent) => {
          collapse = ev.clientX < MIN_PEOPLE * 0.6;
          handle.classList.toggle('is-collapsing', collapse);
          setPeopleWidth(clampPeople(ev.clientX), false);
        };
        const up = () => {
          handle.classList.remove('is-dragging', 'is-collapsing');
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          handle.removeEventListener('pointercancel', up);
          if (collapse) {
            // minimiza e guarda a largura de antes, para voltar igual
            setPeopleWidth(start, false);
            setPeopleHidden(true);
          } else setPeopleWidth(getApp().peopleWidth);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
      }}
      onDoubleClick={() => setPeopleWidth(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const current = e.currentTarget.parentElement?.getBoundingClientRect().width ?? DEFAULT_PEOPLE;
        setPeopleWidth(clampPeople(current + (e.key === 'ArrowRight' ? 24 : -24)));
      }}
    />
  );
}

/** Painel da esquerda: a sala, quem está na chamada, quem está só na órbita e você. */
export function People() {
  const room = useApp((s) => s.room);
  const isHost = useApp((s) => s.isHost);
  const speaking = useApp((s) => s.speaking);
  const meId = useApp((s) => s.meId);
  const [menu, setMenu] = useState(false);
  if (!room) return null;
  const callId = voiceChannelOf(room)?.id;
  // quem está em live vai para o topo (acima do host); depois o host; depois por ordem de chegada
  const rank = (m: Member) => (m.live ? 0 : m.id === room.hostId ? 1 : 2);
  const ordered = [...room.members].sort((a, b) => rank(a) - rank(b) || a.joinedAt - b.joinedAt);
  const inCall = ordered.filter((m) => !!callId && m.voiceChannelId === callId);
  const others = ordered.filter((m) => !inCall.includes(m));
  const alone = room.members.length <= 1;

  return (
    <aside className="people" aria-label="Pessoas na órbita">
      <div className="people__head">
        <button type="button" className={cx('people__room', menu && 'is-open')} onClick={() => setMenu(!menu)} aria-expanded={menu}>
          <OrbitLogo size={26} />
          <span className="people__room-name">
            {room.locked && <Lock size={13} />}
            {room.fixed && <Pin size={13} aria-label="Órbita fixa" />}
            {room.name}
          </span>
          <ChevronDown size={18} className="chev" />
        </button>
        <IconButton label="Minimizar a lista" tipPos="bottom" className="people__hide" onClick={() => setPeopleHidden(true)}>
          <PanelLeftClose size={18} />
        </IconButton>
        <button type="button" className="people__close" aria-label="Fechar" onClick={() => setApp({ peopleOpen: false })}>
          <X size={20} />
        </button>
      </div>
      <PeopleResize />
      {menu && <RoomMenu onClose={() => setMenu(false)} />}

      <div className="people__scroll">
        {alone && isHost && <InviteCard />}
        <h3 className="people__title">
          Na chamada <span>{inCall.length}</span>
        </h3>
        {inCall.map((m) => (
          <PersonRow key={m.id} member={m} host={m.id === room.hostId} me={m.id === meId} speaking={!!speaking[m.id]} />
        ))}
        {!inCall.length && <p className="people__empty">Ninguém na chamada ainda.</p>}
        {others.length > 0 && (
          <>
            <h3 className="people__title">
              Só no chat <span>{others.length}</span>
            </h3>
            {others.map((m) => (
              <PersonRow key={m.id} member={m} host={m.id === room.hostId} me={m.id === meId} speaking={false} />
            ))}
          </>
        )}
      </div>

      <UserPanel />
    </aside>
  );
}

function RoomMenu({ onClose }: { onClose: () => void }) {
  const isHost = useApp((s) => s.isHost);
  const locked = useApp((s) => !!s.room?.locked);
  const listed = useApp((s) => s.room?.listed !== false);
  const fixed = useApp((s) => !!s.room?.fixed);
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <div className="dropdown" role="menu">
        <button type="button" role="menuitem" onClick={run(() => setApp({ modal: { kind: 'invite' } }))}>
          <UserPlus size={16} /> Convidar pessoas
        </button>
        {isHost && (
          <>
            <button type="button" role="menuitem" onClick={run(() => setApp({ modal: { kind: 'room' } }))}>
              <Pencil size={16} /> Editar órbita
            </button>
            <button type="button" role="menuitem" onClick={run(() => setLocked(!locked))}>
              {locked ? <LockOpen size={16} /> : <Lock size={16} />} {locked ? 'Destrancar órbita' : 'Trancar órbita'}
            </button>
            <button type="button" role="menuitem" onClick={run(() => setListed(!listed))}>
              {listed ? <EyeOff size={16} /> : <Eye size={16} />} {listed ? 'Esconder da lista de órbitas' : 'Mostrar na lista de órbitas'}
            </button>
            <button type="button" role="menuitem" onClick={run(() => setFixed(!fixed))}>
              {fixed ? <PinOff size={16} /> : <Pin size={16} />} {fixed ? 'Deixar de ser órbita fixa' : 'Tornar órbita fixa (mesmo link sempre)'}
            </button>
          </>
        )}
        <button type="button" role="menuitem" onClick={run(() => setApp({ modal: { kind: 'settings' } }))}>
          <Settings size={16} /> Configurações
        </button>
        <div className="dropdown__sep" />
        <button type="button" role="menuitem" className="danger" onClick={run(requestLeave)}>
          <LogOut size={16} /> Sair da órbita
        </button>
        {isHost && (
          <button type="button" role="menuitem" className="danger" onClick={run(requestEnd)}>
            <Power size={16} /> Encerrar a órbita para todos
          </button>
        )}
      </div>
    </>
  );
}

function InviteCard() {
  return (
    <div className="invite-card">
      <OrbitLogo size={56} />
      <p>
        <b>Sua órbita está no ar!</b>
        <br />
        Mande o link pros amigos entrarem.
      </p>
      <button type="button" className="btn btn--primary btn--sm" onClick={() => void copyInvite()}>
        <Copy size={14} /> Copiar convite
      </button>
    </div>
  );
}

/** Uma linha por pessoa: só redesenha quando algo dessa pessoa muda (não a cada fala de outra). */
const PersonRow = memo(function PersonRow({ member, host, me, speaking }: { member: Member; host: boolean; me: boolean; speaking: boolean }) {
  const muted = member.serverMuted || !member.micOn || member.deafened;
  const row = (
    <button type="button" className={cx('person', member.reconnecting && 'is-away')} onClick={(e) => openMemberCard(member.id, e.currentTarget)}>
      <Planet memberId={member.id} name={member.name} color={member.color} size={34} host={host} speaking={speaking} live={!!member.live} />
      <span className="person__text">
        <span className={cx('person__name', host && 'is-host')}>
          {member.name}
          {me && <span className="muted"> (você)</span>}
        </span>
        <span className="person__status">
          {member.reconnecting ? (
            'Reconectando…'
          ) : member.live && me ? (
            <span className="live-text">● Você está ao vivo</span>
          ) : member.live ? (
            <span
              className="live-text"
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                openLive(member.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation();
                  openLive(member.id);
                }
              }}
            >
              ● Ao vivo — assistir
            </span>
          ) : host ? (
            <>
              <Crown size={11} /> host
            </>
          ) : member.voiceChannelId ? (
            'Na chamada'
          ) : (
            'Online'
          )}
        </span>
      </span>
      <span className="person__icons">
        {!me && otherBuild(member.build) && (
          <span className="person__version" title="Versão diferente do Órbita: peça para essa pessoa atualizar a página (Ctrl+F5)" role="img" aria-label="Versão diferente do Órbita">
            <TriangleAlert size={14} />
          </span>
        )}
        {member.voiceChannelId && !me && <SignalBars memberId={member.id} />}
        {member.cameraOn && <Video size={14} />}
        {member.voiceChannelId && muted && <MicOff size={14} className={member.serverMuted ? 'danger' : undefined} />}
        {member.deafened && <HeadphoneOff size={14} />}
      </span>
    </button>
  );
  if (!member.live || me) return row;
  // passando o mouse em quem está em live: um balão para abrir a live
  return (
    <div className="person-wrap">
      {row}
      <div className="person__livepop" role="tooltip">
        <button type="button" className="btn btn--live btn--sm" onClick={() => openLive(member.id)}>
          <Radio size={14} /> Assistir live de {member.name}
        </button>
      </div>
    </div>
  );
});


function UserPanel() {
  const profile = useApp((s) => s.profile);
  const micOn = useApp((s) => s.micOn);
  const deafened = useApp((s) => s.deafened);
  const speaking = useApp((s) => (s.meId ? !!s.speaking[s.meId] : false));
  const isHost = useApp((s) => s.isHost);
  const code = useApp((s) => s.code);
  const inCall = useApp((s) => s.inCall);
  const serverMuted = useApp((s) => !!s.room?.members.find((m) => m.id === s.meId)?.serverMuted);
  const muted = !micOn || deafened || serverMuted;
  return (
    <div className="user-panel">
      <button type="button" className="user-panel__me" onClick={() => setApp({ modal: { kind: 'settings', tab: 'perfil' } })} title="Editar perfil">
        <Planet name={profile.name} color={profile.color} avatar={profile.avatar} planet={profile.planet} size={34} speaking={speaking} host={isHost} />
        <span className="user-panel__text">
          <span className="user-panel__name">{profile.name}</span>
          <span className="user-panel__sub">{inCall ? 'na chamada' : `#${code}`}</span>
        </span>
      </button>
      <IconButton
        label={serverMuted ? 'Silenciado pelo host' : muted ? 'Ativar microfone' : 'Silenciar microfone'}
        className={cx(muted && 'is-off')}
        onClick={toggleMic}
      >
        {muted ? <MicOff size={19} /> : <Mic size={19} />}
      </IconButton>
      <IconButton label={deafened ? 'Ativar áudio' : 'Ensurdecer'} className={cx(deafened && 'is-off')} onClick={toggleDeafen}>
        {deafened ? <HeadphoneOff size={19} /> : <Headphones size={19} />}
      </IconButton>
      <IconButton label="Configurações" onClick={() => setApp({ modal: { kind: 'settings' } })}>
        <Settings size={19} />
      </IconButton>
    </div>
  );
}
