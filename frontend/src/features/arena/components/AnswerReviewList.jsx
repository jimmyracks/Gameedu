export default function AnswerReviewList({ answers, gameType }) {
  if (!answers.length) {
    return <p className="answer-review-empty">Pembahasan untuk permainan ini belum tersedia.</p>
  }

  return (
    <div className="answer-review-list">
      {answers.map((answer, index) => (
        <article className={`answer-review-item${answer.isCorrect ? ' is-correct' : ''}`} key={`${answer.turnIndex}-${index}`}>
          <div className="answer-review-heading">
            <strong>{gameType === 'territory_grid' ? `Giliran ${answer.turnIndex + 1}` : `Soal ${answer.questionNumber}`}</strong>
            <span>{answer.isCorrect ? 'Benar' : answer.isAnswered ? 'Belum tepat' : 'Tidak dijawab'}</span>
          </div>
          <p>{answer.prompt}</p>
          {answer.isAnswered && <small>Jawabanmu: {answer.selectedLabel || answer.selectedChoice}</small>}
          <small>Jawaban benar: {answer.correctLabel || answer.correctChoice || 'Tidak tersedia'}</small>
          <p className="answer-review-explanation">{answer.explanation || 'Pembahasan belum ditambahkan oleh guru.'}</p>
        </article>
      ))}
    </div>
  )
}
