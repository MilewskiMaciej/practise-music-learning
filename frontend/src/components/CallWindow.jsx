import React, { useState, useEffect, useCallback, useRef } from 'react';
import { apiUrl, appPath } from '../api';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  AlertCircle,
  Piano,
  Volume2,
} from 'lucide-react';

async function getRtcConfig() {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
  ];

  // Optional free Metered.ca TURN API (50GB/month free):
  // Set VITE_METERED_DOMAIN (e.g. myapp.metered.live) & VITE_METERED_API_KEY on Render (Frontend Static Site)
  const meteredDomain = (import.meta.env.VITE_METERED_DOMAIN || '').trim();
  const meteredKey = (import.meta.env.VITE_METERED_API_KEY || '').trim();
  if (meteredDomain && meteredKey) {
    try {
      let host = meteredDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      if (!host.includes('.')) {
        host = `${host}.metered.live`;
      }
      const res = await fetch(`https://${host}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredKey)}`);
      if (res.ok) {
        const dynamicServers = await res.json();
        if (Array.isArray(dynamicServers) && dynamicServers.length > 0) {
          console.info('[WebRTC] Załadowano serwery TURN z Metered:', dynamicServers.length);
          return {
            rtcConfig: { iceServers: [...dynamicServers, ...iceServers], iceCandidatePoolSize: 10 },
            hasTurn: true,
          };
        }
      } else {
        console.warn('[WebRTC] Błąd pobierania kluczy TURN z Metered:', res.status);
      }
    } catch (err) {
      console.warn('[WebRTC] Wyjątek podczas pobierania kluczy TURN:', err);
    }
  } else {
    console.warn('[WebRTC] Brak zmiennych VITE_METERED_DOMAIN / VITE_METERED_API_KEY — używam tylko STUN.');
  }

  // Optional manual TURN server credentials
  if (import.meta.env.VITE_TURN_URL) {
    iceServers.unshift({
      urls: import.meta.env.VITE_TURN_URL,
      username: import.meta.env.VITE_TURN_USER || '',
      credential: import.meta.env.VITE_TURN_PASS || '',
    });
    return {
      rtcConfig: { iceServers, iceCandidatePoolSize: 10 },
      hasTurn: true,
    };
  }

  return {
    rtcConfig: { iceServers, iceCandidatePoolSize: 10 },
    hasTurn: false,
  };
}

// Boost Opus audio bitrate (128 kbps) and disable DTX silence chopping in SDP
function enhanceOpusSdp(sdp, bitrate = 128000) {
  if (!sdp) return sdp;
  const opusMatch = sdp.match(/a=rtpmap:(\d+)\s+opus\/48000/i);
  if (!opusMatch) return sdp;
  const pt = opusMatch[1];
  const fmtpRegex = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`);
  if (fmtpRegex.test(sdp)) {
    return sdp.replace(fmtpRegex, (match, params) => {
      let updated = params;
      if (!/maxaveragebitrate=/i.test(updated)) {
        updated += `;maxaveragebitrate=${bitrate}`;
      }
      if (!/usedtx=/i.test(updated)) {
        updated += ';usedtx=0';
      }
      return `a=fmtp:${pt} ${updated}`;
    });
  }
  return sdp.replace(
    new RegExp(`(a=rtpmap:${pt} opus\\/48000[^\\r\\n]*)`, 'i'),
    `$1\r\na=fmtp:${pt} minptime=10;useinbandfec=1;maxaveragebitrate=${bitrate};usedtx=0`
  );
}

// Wait briefly for initial ICE candidates to be embedded directly in SDP offer/answer
function waitForIceGathering(pc, timeoutMs = 1500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onStateChange);
      resolve();
    }, timeoutMs);
    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onStateChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onStateChange);
  });
}

function formatDuration(seconds) {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function CallWindow({ currentUser }) {
  // Capture query params once on mount so re-renders never lose callType / peer info
  const [callParams] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      mode: params.get('mode') || 'outgoing',
      callType: params.get('type') === 'video' ? 'video' : 'audio',
      paramCallId: params.get('callId') || '',
      paramPeerId: params.get('peerId') || '',
      paramPeerName: params.get('peerName') || 'Rozmówca',
    };
  });

  const { mode, callType, paramCallId, paramPeerId, paramPeerName } = callParams;

  // 'connecting' | 'ringing' | 'active' | 'ended'
  const [status, setStatus] = useState('connecting');
  const [peerName, setPeerName] = useState(paramPeerName);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [iceStatus, setIceStatus] = useState('new');
  const [hasTurn, setHasTurn] = useState(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [error, setError] = useState('');
  const [endReason, setEndReason] = useState('');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const callIdRef = useRef(paramCallId || null);
  const myRoleRef = useRef(mode === 'incoming' ? 'callee' : 'caller');
  const addedCandidatesRef = useRef(0);
  const answerAppliedRef = useRef(false);
  const startedRef = useRef(false);
  const endedRef = useRef(false);

  const notifyOtherTabs = useCallback(() => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('piano_messages');
        ch.postMessage({ type: 'updated', ts: Date.now() });
        ch.close();
      }
    } catch {}
  }, []);

  const stopMedia = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);
    remoteStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
  }, []);

  const endCallOnServer = useCallback(
    (action = 'end') => {
      const cid = callIdRef.current;
      if (!cid || endedRef.current) return;
      endedRef.current = true;
      fetch(apiUrl(`/api/calls/${cid}/end/`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
        keepalive: true,
      })
        .then(() => notifyOtherTabs())
        .catch(() => {});
    },
    [notifyOtherTabs]
  );

  // Set window title
  useEffect(() => {
    document.title = `${callType === 'video' ? 'Rozmowa wideo' : 'Rozmowa audio'} — ${peerName} | Practice Music Learning`;
  }, [callType, peerName]);

  // Call duration timer
  useEffect(() => {
    if (status !== 'active') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const tryPlayElement = useCallback((el, isRemote = false) => {
    if (!el || !el.srcObject) return;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (isRemote) setAutoplayBlocked(true);
      });
    }
  }, []);

  // Attach streams to video/audio elements ONLY when srcObject actually changes (prevents mobile video stutter)
  useEffect(() => {
    if (localVideoRef.current) {
      const targetLocal =
        isScreenSharing && screenStreamRef.current
          ? screenStreamRef.current
          : localStreamRef.current;
      if (targetLocal && localVideoRef.current.srcObject !== targetLocal) {
        localVideoRef.current.srcObject = targetLocal;
        tryPlayElement(localVideoRef.current, false);
      }
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
        tryPlayElement(remoteVideoRef.current, true);
      }
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStreamRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
        tryPlayElement(remoteAudioRef.current, true);
      }
    }
  }, [status, isCameraOff, isScreenSharing, tryPlayElement]);

  // Initialize WebRTC call on mount
  useEffect(() => {
    if (!currentUser || startedRef.current) return;
    startedRef.current = true;

    const initCall = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Twoja przeglądarka nie obsługuje połączeń audio/wideo WebRTC.');
        setStatus('ended');
        return;
      }

      try {
        const mediaConstraints = {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: 48000,
          },
          video:
            callType === 'video'
              ? {
                  facingMode: 'user',
                  width: { ideal: 480, max: 640 },
                  height: { ideal: 360, max: 480 },
                  frameRate: { ideal: 20, max: 24 },
                }
              : false,
        };

        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(mediaConstraints);
        } catch {
          // Fallback to basic constraints if device rejects ideal width/height
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType === 'video',
          });
        }

        localStreamRef.current = stream;
        if (localVideoRef.current && localVideoRef.current.srcObject !== stream) {
          localVideoRef.current.srcObject = stream;
          tryPlayElement(localVideoRef.current, false);
        }

        const { rtcConfig, hasTurn: turnReady } = await getRtcConfig();
        setHasTurn(turnReady);
        const pc = new RTCPeerConnection(rtcConfig);
        pcRef.current = pc;

        stream.getTracks().forEach((track) => {
          const sender = pc.addTrack(track, stream);
          if (track.kind === 'audio' && sender && typeof sender.getParameters === 'function') {
            try {
              const params = sender.getParameters();
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.encodings[0].maxBitrate = 128000;
              sender.setParameters(params).catch(() => {});
            } catch {}
          }
        });

        pc.oniceconnectionstatechange = () => {
          const nextState = pc.iceConnectionState || 'new';
          setIceStatus(nextState);
          if (nextState === 'failed' && typeof pc.restartIce === 'function') {
            try {
              pc.restartIce();
            } catch {}
          }
        };

        pc.ontrack = (event) => {
          let incomingStream = event.streams && event.streams[0];
          if (!incomingStream) {
            const existingTracks = remoteStreamRef.current
              ? remoteStreamRef.current.getTracks()
              : [];
            const tracks = existingTracks.some((t) => t.id === event.track.id)
              ? existingTracks
              : [...existingTracks, event.track];
            incomingStream = new MediaStream(tracks);
          }
          remoteStreamRef.current = incomingStream;

          if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== incomingStream) {
            remoteVideoRef.current.srcObject = incomingStream;
            tryPlayElement(remoteVideoRef.current, true);
          }
          if (remoteAudioRef.current && remoteAudioRef.current.srcObject !== incomingStream) {
            remoteAudioRef.current.srcObject = incomingStream;
            tryPlayElement(remoteAudioRef.current, true);
          }
        };

        const bufferedCandidates = [];
        pc.onicecandidate = (event) => {
          if (!event.candidate) return;
          const candJson = event.candidate.toJSON ? event.candidate.toJSON() : event.candidate;
          if (callIdRef.current) {
            fetch(apiUrl(`/api/calls/${callIdRef.current}/candidate/`), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: myRoleRef.current, candidate: candJson }),
            }).catch(() => {});
          } else {
            bufferedCandidates.push(candJson);
          }
        };

        if (mode === 'outgoing') {
          const offer = await pc.createOffer();
          const enhancedOffer = {
            type: offer.type,
            sdp: enhanceOpusSdp(offer.sdp, 128000),
          };
          await pc.setLocalDescription(enhancedOffer);
          await waitForIceGathering(pc, 2500);

          const res = await fetch(apiUrl('/api/calls/start/'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              caller_id: currentUser.id,
              caller_name: currentUser.username,
              callee_id: Number(paramPeerId),
              callee_name: paramPeerName,
              call_type: callType,
              offer: {
                type: pc.localDescription.type,
                sdp: pc.localDescription.sdp,
              },
            }),
          });
          const session = await res.json();
          if (!res.ok) {
            stopMedia();
            setError(session.error || 'Nie udało się rozpocząć połączenia.');
            setStatus('ended');
            return;
          }

          callIdRef.current = session.call_id;
          setPeerName(session.callee_name || paramPeerName);
          for (const cand of bufferedCandidates) {
            fetch(apiUrl(`/api/calls/${session.call_id}/candidate/`), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: 'caller', candidate: cand }),
            }).catch(() => {});
          }
          setStatus('ringing');
          notifyOtherTabs();
        } else {
          // Incoming call: fetch offer and send SDP answer
          const callRes = await fetch(
            apiUrl(`/api/calls/active/?user_id=${currentUser.id}&call_id=${paramCallId}`),
            { cache: 'no-store' }
          );
          const callData = await callRes.json();
          const session = callData.call;

          if (!session || session.status === 'ended' || session.status === 'rejected') {
            stopMedia();
            setEndReason('Połączenie zostało zakończone zanim zostało odebrane.');
            setStatus('ended');
            return;
          }

          callIdRef.current = session.call_id;
          setPeerName(session.caller_name || paramPeerName);

          await pc.setRemoteDescription(new RTCSessionDescription(session.offer));
          const callerCands = session.caller_candidates || [];
          for (const cand of callerCands) {
            addedCandidatesRef.current += 1;
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }

          const answer = await pc.createAnswer();
          const enhancedAnswer = {
            type: answer.type,
            sdp: enhanceOpusSdp(answer.sdp, 128000),
          };
          await pc.setLocalDescription(enhancedAnswer);
          await waitForIceGathering(pc, 2500);

          const ansRes = await fetch(apiUrl(`/api/calls/${session.call_id}/answer/`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              answer: {
                type: pc.localDescription.type,
                sdp: pc.localDescription.sdp,
              },
            }),
          });
          if (!ansRes.ok) {
            stopMedia();
            setError('Nie udało się odebrać połączenia.');
            setStatus('ended');
            return;
          }

          for (const cand of bufferedCandidates) {
            fetch(apiUrl(`/api/calls/${session.call_id}/candidate/`), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ role: 'callee', candidate: cand }),
            }).catch(() => {});
          }

          setStatus('active');
          notifyOtherTabs();
        }
      } catch {
        stopMedia();
        setError(
          callType === 'video'
            ? 'Brak dostępu do kamery lub mikrofonu. Zezwól przeglądarce na dostęp do urządzeń.'
            : 'Brak dostępu do mikrofonu. Zezwól przeglądarce na dostęp do mikrofonu.'
        );
        setStatus('ended');
      }
    };

    initCall();

    const handleBeforeUnload = () => {
      endCallOnServer('end');
      stopMedia();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [currentUser, mode, callType, paramCallId, paramPeerId, paramPeerName, stopMedia, endCallOnServer, notifyOtherTabs]);

  // Poll signaling state for SDP answer, ICE candidates, and remote hangup
  useEffect(() => {
    if (!currentUser || status === 'ended') return;

    const poll = async () => {
      const cid = callIdRef.current;
      if (!cid) return;
      try {
        const res = await fetch(
          apiUrl(`/api/calls/active/?user_id=${currentUser.id}&call_id=${cid}`),
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        const remoteCall = data.call;

        if (!remoteCall || remoteCall.status === 'ended' || remoteCall.status === 'rejected') {
          endedRef.current = true;
          stopMedia();
          setEndReason(
            remoteCall?.status === 'rejected'
              ? 'Rozmówca odrzucił połączenie.'
              : 'Rozmowa została zakończona.'
          );
          setStatus('ended');
          return;
        }

        const amCaller = myRoleRef.current === 'caller';
        if (
          amCaller &&
          remoteCall.status === 'active' &&
          remoteCall.answer &&
          pcRef.current &&
          !answerAppliedRef.current
        ) {
          answerAppliedRef.current = true;
          try {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(remoteCall.answer));
            setStatus('active');
          } catch {}
        }

        if (pcRef.current && pcRef.current.remoteDescription) {
          const peerCands = amCaller
            ? remoteCall.callee_candidates || []
            : remoteCall.caller_candidates || [];
          while (addedCandidatesRef.current < peerCands.length) {
            const cand = peerCands[addedCandidatesRef.current];
            addedCandidatesRef.current += 1;
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          }
        }
      } catch {}
    };

    const id = setInterval(poll, 1000);
    return () => clearInterval(id);
  }, [currentUser, status, stopMedia]);

  const handleHangup = () => {
    endCallOnServer('end');
    stopMedia();
    setEndReason('Zakończono połączenie.');
    setStatus('ended');
    if (window.opener) {
      try {
        window.close();
      } catch {}
    } else {
      window.location.href = appPath('/contact');
    }
  };

  const handleManualUnmute = () => {
    setAutoplayBlocked(false);
    if (remoteVideoRef.current) {
      remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1.0;
      remoteAudioRef.current.play().catch(() => {});
    }
    if (localVideoRef.current) {
      localVideoRef.current.play().catch(() => {});
    }
  };

  const toggleMute = () => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    const nextOff = !isCameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  };

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      screenStreamRef.current = null;
    }

    if (pcRef.current) {
      const videoSender = pcRef.current
        .getSenders()
        .find((s) => s.track && s.track.kind === 'video');
      const cameraTrack = localStreamRef.current?.getVideoTracks()?.[0] || null;
      if (videoSender) {
        try {
          await videoSender.replaceTrack(cameraTrack);
        } catch {}
      }
    }

    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    setIsScreenSharing(false);
  }, []);

  const toggleScreenShare = async () => {
    setError('');
    if (isScreenSharing) {
      await stopScreenShare();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setError('Twoja przeglądarka nie obsługuje udostępniania ekranu.');
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = screenStream;
      screenTrack.onended = () => {
        stopScreenShare();
      };

      if (pcRef.current) {
        const videoSender = pcRef.current
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(screenTrack);
        } else {
          pcRef.current.addTrack(screenTrack, screenStream);
        }
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = screenStream;
      }
      setIsScreenSharing(true);
    } catch {
      // User cancelled screen picker or denied permission
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between font-sans select-none">
      {/* Górny pasek okna rozmowy */}
      <header className="border-b border-slate-800 bg-slate-900/95 px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shrink-0">
            <Piano className="w-4 h-4 text-slate-950" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {callType === 'video' ? 'Konsultacja wideo' : 'Konsultacja audio'} — {peerName}
            </div>
            <div className="text-[11px] text-slate-400">
              Practice Music Learning
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status !== 'ended' && (
            <span
              className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                iceStatus === 'connected' || iceStatus === 'completed'
                  ? 'bg-emerald-400'
                  : iceStatus === 'failed' || iceStatus === 'disconnected'
                  ? 'bg-red-400'
                  : 'bg-amber-400'
              }`}
              title={`WebRTC ICE: ${iceStatus} | TURN: ${hasTurn === true ? 'aktywny' : hasTurn === false ? 'brak' : 'sprawdzanie'}`}
            />
          )}
          <span className="text-xs font-mono font-bold text-amber-400">
            {status === 'active'
              ? `${formatDuration(seconds)}${
                  iceStatus === 'connected' || iceStatus === 'completed'
                    ? ' • Połączono'
                    : iceStatus === 'failed'
                    ? hasTurn === false
                      ? ' • Brak P2P (brak TURN)'
                      : ' • Brak P2P'
                    : ' • Łączenie...'
                }`
              : status === 'ringing'
              ? 'Dzwonienie...'
              : status === 'connecting'
              ? 'Łączenie...'
              : 'Zakończono'}
          </span>
        </div>
      </header>

      {/* Główny obszar rozmowy */}
      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-4">
        {error && (
          <div className="w-full max-w-md mb-4 flex items-center gap-2 bg-red-500/10 border border-red-500/30 text-red-300 text-xs px-4 py-3 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {autoplayBlocked && status !== 'ended' && (
          <button
            type="button"
            onClick={handleManualUnmute}
            className="mb-3 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Kliknij, aby włączyć dźwięk i obraz rozmówcy</span>
          </button>
        )}

        {status === 'ended' ? (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-4 max-w-sm w-full shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-400">
              <PhoneOff className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">Połączenie zakończone</h2>
              {endReason && <p className="text-xs text-slate-400">{endReason}</p>}
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.opener) {
                  window.close();
                } else {
                  window.location.href = appPath('/contact');
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              {window.opener ? 'Zamknij okno' : 'Wróć do wiadomości'}
            </button>
          </div>
        ) : callType === 'video' ? (
          <div className="relative w-full max-w-6xl h-[76vh] min-h-[440px] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <audio ref={remoteAudioRef} autoPlay playsInline />

            {status !== 'active' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 gap-3 text-center p-4">
                <div className="w-16 h-16 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 animate-pulse">
                  <Video className="w-7 h-7" />
                </div>
                <div className="text-sm font-bold text-white">{peerName}</div>
                <div className="text-xs text-slate-400">
                  {status === 'ringing'
                    ? 'Oczekiwanie na odebranie połączenia...'
                    : 'Nawiązywanie połączenia...'}
                </div>
              </div>
            )}

            {isScreenSharing && (
              <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] flex items-center gap-1.5 shadow-lg">
                <Monitor className="w-3.5 h-3.5" />
                <span>Udostępniasz ekran</span>
              </div>
            )}

            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`absolute bottom-4 right-4 w-44 sm:w-56 h-28 sm:h-36 rounded-xl object-cover border-2 border-amber-500/70 shadow-xl bg-slate-950 ${
                isCameraOff && !isScreenSharing ? 'opacity-20' : ''
              }`}
            />
          </div>
        ) : (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-10 text-center space-y-4 max-w-md w-full shadow-2xl">
            <div className="w-20 h-20 mx-auto rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Phone className={`w-9 h-9 ${status !== 'active' ? 'animate-pulse' : ''}`} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">{peerName}</h2>
              <p className="text-xs text-slate-400">
                {status === 'active'
                  ? 'Rozmowa głosowa w toku'
                  : status === 'ringing'
                  ? 'Oczekiwanie na odebranie połączenia...'
                  : 'Łączenie...'}
              </p>
            </div>
            <audio ref={remoteAudioRef} autoPlay />
          </div>
        )}
      </main>

      {/* Dolny pasek kontrolek */}
      {status !== 'ended' && (
        <footer className="border-t border-slate-800 bg-slate-900/95 px-5 py-4 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={toggleMute}
            title={isMuted ? 'Włącz mikrofon' : 'Wycisz mikrofon'}
            className={`p-3 rounded-xl border transition-colors cursor-pointer ${
              isMuted
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-amber-500/50 hover:text-amber-400'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {callType === 'video' && (
            <>
              <button
                type="button"
                onClick={toggleCamera}
                title={isCameraOff ? 'Włącz kamerę' : 'Wyłącz kamerę'}
                className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                  isCameraOff
                    ? 'bg-red-500/15 border-red-500/40 text-red-400'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-amber-500/50 hover:text-amber-400'
                }`}
              >
                {isCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>

              <button
                type="button"
                onClick={toggleScreenShare}
                title={isScreenSharing ? 'Zatrzymaj udostępnianie ekranu' : 'Udostępnij ekran'}
                className={`px-3.5 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  isScreenSharing
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-amber-500/50 hover:text-amber-400'
                }`}
              >
                {isScreenSharing ? (
                  <>
                    <MonitorOff className="w-4 h-4" />
                    <span className="hidden sm:inline">Zatrzymaj ekran</span>
                  </>
                ) : (
                  <>
                    <Monitor className="w-4 h-4" />
                    <span className="hidden sm:inline">Udostępnij ekran</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleHangup}
            className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Zakończ</span>
          </button>
        </footer>
      )}
    </div>
  );
}
