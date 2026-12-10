import { apiRequest, isPreviewMode } from './api.js'

export async function loadStudentPreviewRoom(code) {
  const { room } = await apiRequest(`/api/rooms/${code}`)
  return room
}

export function loadStudentPreviewRooms() {
  return apiRequest('/api/rooms')
}

export function loadStudentPreviewHistory() {
  return apiRequest('/api/rooms/history')
}

export async function loadStudentDashboard() {
  const [home, ranking] = await Promise.all([
    apiRequest('/api/mobile/beranda'),
    apiRequest('/api/mobile/peringkat?periode=minggu'),
  ])

  return {
    rooms: home.sesiAktif.map((session) => ({
      code: session.kodeRoom,
      title: session.nama,
      subject: session.mapel,
      chapter: session.bab,
      gameType: session.template === 'rebut_sawah' ? 'territory_grid' : 'speed_clash',
      status: session.status,
      joined: false,
    })),
    statistics: home.statistik,
    history: home.latihanTerakhir.map((attempt) => ({
      id: String(attempt.id),
      title: attempt.judul,
      score: Number(attempt.skor || 0),
      createdAt: attempt.selesaiAt || attempt.mulaiAt,
    })),
    classLeaderboard: ranking.siswa.map((student) => ({
      id: String(student.siswaId),
      name: student.nama,
      team: student.tim,
      score: student.poin,
    })),
  }
}

export function joinStudentSession(code) {
  if (isPreviewMode()) {
    return apiRequest('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
  }
  return apiRequest('/api/mobile/sesi/gabung', {
    method: 'POST',
    body: JSON.stringify({ kodeRoom: code }),
  })
}

export function submitStudentPreviewAnswer(code, answer) {
  return apiRequest(`/api/rooms/${code}/answer`, {
    method: 'POST',
    body: JSON.stringify({ answer }),
  })
}

export function claimStudentPreviewTerritory(code, payload) {
  return apiRequest(`/api/rooms/${code}/claim`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function changeStudentPreviewQuestion(code, action, questionIndex) {
  return apiRequest(`/api/rooms/${code}/${action}`, {
    method: 'POST',
    body: JSON.stringify({ questionIndex }),
  })
}
