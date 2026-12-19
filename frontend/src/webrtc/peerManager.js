/**
 * WebRTC Peer Manager for real-time collaborative piano jam sessions.
 * Exchanging musical notes and synth parameters with ultra-low latency.
 */

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class PeerManager {
  constructor({ onPeerNoteDown, onPeerNoteUp, onStatusChange, onPeerMessage }) {
    this.pc = null;
    this.dataChannel = null;
    this.roomCode = null;
    this.role = null; // 'host' | 'guest'
    this.status = 'disconnected'; // 'disconnected' | 'connecting' | 'connected'
    
    this.onPeerNoteDown = onPeerNoteDown || (() => {});
    this.onPeerNoteUp = onPeerNoteUp || (() => {});
    this.onStatusChange = onStatusChange || (() => {});
    this.onPeerMessage = onPeerMessage || (() => {});
    
    this.pollInterval = null;
    this.isDemoActive = false;
    this.demoTimer = null;
  }

  updateStatus(newStatus) {
    this.status = newStatus;
    this.onStatusChange(newStatus);
  }

  // Set up Data Channel listeners
  setupDataChannel(channel) {
    this.dataChannel = channel;
    this.dataChannel.onopen = () => {
      this.updateStatus('connected');
    };
    this.dataChannel.onclose = () => {
      this.updateStatus('disconnected');
    };
    this.dataChannel.onerror = (err) => {
      console.warn('DataChannel error:', err);
    };
    this.dataChannel.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'NOTE_ON') {
          this.onPeerNoteDown(data.note, data.velocity || 0.85);
        } else if (data.type === 'NOTE_OFF') {
          this.onPeerNoteUp(data.note);
        } else if (data.type === 'CHAT' || data.type === 'PRESET') {
          this.onPeerMessage(data);
        }
      } catch (err) {
        console.warn('Failed to parse WebRTC peer message:', err);
      }
    };
  }

  // 1. Host creates a Jam Room
  async createRoom(hostName = 'Host Pianist') {
    this.cleanup();
    this.role = 'host';
    this.updateStatus('connecting');

    this.pc = new RTCPeerConnection(RTC_CONFIG);

    // Host creates the DataChannel
    const channel = this.pc.createDataChannel('piano-jam', { ordered: true });
    this.setupDataChannel(channel);

    // Gather ICE candidates
    const gatheredCandidates = [];
    this.pc.onicecandidate = (event) => {
      if (event.candidate && this.roomCode) {
        this.sendCandidateToBackend(this.roomCode, 'host', event.candidate);
      }
    };

    // Create SDP Offer
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    // Post to Django API
    const response = await fetch('/api/rooms/create/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        host_name: hostName,
        offer: { sdp: offer.sdp, type: offer.type }
      })
    });

    if (!response.ok) throw new Error('Failed to create room on server');
    const data = await response.json();
    this.roomCode = data.room_code;

    // Start polling for guest answer
    this.startPollingForGuestAnswer(this.roomCode);
    return this.roomCode;
  }

  // 2. Guest joins a Jam Room
  async joinRoom(roomCode, guestName = 'Guest Pianist') {
    this.cleanup();
    this.role = 'guest';
    this.roomCode = roomCode.toUpperCase().trim();
    this.updateStatus('connecting');

    // Fetch room offer from Django
    const res = await fetch(`/api/rooms/${this.roomCode}/`);
    if (!res.ok) throw new Error(`Room ${this.roomCode} not found`);
    const roomData = await res.json();

    if (!roomData.host_offer) {
      throw new Error('Host has not generated an offer yet');
    }

    this.pc = new RTCPeerConnection(RTC_CONFIG);

    this.pc.ondatachannel = (event) => {
      this.setupDataChannel(event.channel);
    };

    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendCandidateToBackend(this.roomCode, 'guest', event.candidate);
      }
    };

    // Set Remote Description from Host Offer
    await this.pc.setRemoteDescription(new RTCSessionDescription(roomData.host_offer));

    // Create and Set Local Answer
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);

    // Send Answer to Django API
    await fetch(`/api/rooms/${this.roomCode}/answer/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guest_name: guestName,
        answer: { sdp: answer.sdp, type: answer.type }
      })
    });

    // Add any existing host ICE candidates
    if (roomData.host_candidates && roomData.host_candidates.length > 0) {
      for (const cand of roomData.host_candidates) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch (e) {}
      }
    }

    return this.roomCode;
  }

  // Host polls Django API for guest answer
  startPollingForGuestAnswer(roomCode) {
    if (this.pollInterval) clearInterval(this.pollInterval);

    this.pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${roomCode}/`);
        if (!res.ok) return;
        const data = await res.json();

        if (data.guest_answer && this.pc && !this.pc.currentRemoteDescription) {
          await this.pc.setRemoteDescription(new RTCSessionDescription(data.guest_answer));

          // Add guest candidates
          if (data.guest_candidates && data.guest_candidates.length > 0) {
            for (const cand of data.guest_candidates) {
              try {
                await this.pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch (e) {}
            }
          }
          clearInterval(this.pollInterval);
          this.pollInterval = null;
        }
      } catch (err) {
        console.warn('Polling error:', err);
      }
    }, 1500);
  }

  async sendCandidateToBackend(roomCode, role, candidate) {
    try {
      await fetch(`/api/rooms/${roomCode}/candidate/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, candidate: candidate.toJSON ? candidate.toJSON() : candidate })
      });
    } catch (e) {}
  }

  // Send note to connected peer
  broadcastNoteDown(note, velocity = 0.85) {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify({ type: 'NOTE_ON', note, velocity }));
    }
  }

  broadcastNoteUp(note) {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify({ type: 'NOTE_OFF', note }));
    }
  }

  broadcastMessage(messageText) {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      this.dataChannel.send(JSON.stringify({ type: 'CHAT', text: messageText }));
    }
  }

  // Virtual Demo Peer (for immediate local demonstration)
  startDemoPeer(baseOctave = 3) {
    this.isDemoActive = true;
    this.updateStatus('connected');

    const demoNotes = [
      `C${baseOctave}`, `E${baseOctave}`, `G${baseOctave}`, 
      `B${baseOctave}`, `C${baseOctave + 1}`, `E${baseOctave + 1}`
    ];

    let step = 0;
    this.demoTimer = setInterval(() => {
      if (!this.isDemoActive) return;
      const note = demoNotes[step % demoNotes.length];
      this.onPeerNoteDown(note, 0.8);
      setTimeout(() => {
        if (this.isDemoActive) this.onPeerNoteUp(note);
      }, 400);
      step++;
    }, 1200);
  }

  stopDemoPeer() {
    this.isDemoActive = false;
    if (this.demoTimer) clearInterval(this.demoTimer);
    this.demoTimer = null;
    this.updateStatus('disconnected');
  }

  cleanup() {
    if (this.pollInterval) clearInterval(this.pollInterval);
    if (this.demoTimer) clearInterval(this.demoTimer);
    if (this.dataChannel) {
      try { this.dataChannel.close(); } catch (e) {}
    }
    if (this.pc) {
      try { this.pc.close(); } catch (e) {}
    }
    this.pc = null;
    this.dataChannel = null;
    this.roomCode = null;
    this.role = null;
    this.isDemoActive = false;
    this.updateStatus('disconnected');
  }
}

