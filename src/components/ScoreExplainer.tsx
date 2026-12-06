export function ScoreExplainer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`explainer ${compact ? 'compact' : ''}`}>
      <p>
        <strong>What it measures.</strong> The AI similarity score is the share of the essay's
        text whose writing patterns closely resemble text produced by AI writing tools, based on
        comparison with a library of AI-generated reference papers on the same topic.
      </p>
      <p>
        <strong>What it is not.</strong> It is <em>not</em> a probability that the student cheated,
        and it is not proof of AI use. Formal or formulaic writing, non-native English, templates,
        and heavy editing with grammar tools can all raise the score.
      </p>
      <ul className="bands">
        <li>
          <span className="score score-low score-sm"><strong>0–19%</strong></span> Few or no passages
          resemble AI-generated text.
        </li>
        <li>
          <span className="score score-moderate score-sm"><strong>20–49%</strong></span> Some
          passages resemble AI text. Read the highlighted passages in context.
        </li>
        <li>
          <span className="score score-high score-sm"><strong>50%+</strong></span> Much of the essay
          resembles AI text. Worth a closer look and possibly a conversation.
        </li>
      </ul>
      {!compact && (
        <p>
          <strong>How to use it.</strong> Treat the score as a prompt to read more carefully, not a
          verdict. Compare against the student's earlier work, look at whether highlighted passages
          contain specific, personal or course-related detail, and talk with the student before
          drawing conclusions.
        </p>
      )}
    </div>
  )
}
