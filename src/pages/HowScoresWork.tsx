import { Card } from '../components/ui'
import { ScoreExplainer } from '../components/ScoreExplainer'

export function HowScoresWork() {
  return (
    <div className="page page-narrow">
      <h1>How AI similarity scores work</h1>
      <p className="muted">
        A plain-language guide to what the score measures and how much weight to give it.
      </p>
      <Card>
        <ScoreExplainer />
      </Card>
      <Card>
        <h3>What the highlights mean</h3>
        <p>
          Each sentence is compared against AI-generated reference papers. Sentences whose phrasing,
          structure and word choice closely resemble AI-generated text are highlighted. Darker
          highlights mean stronger resemblance. Hover or click a highlight to see why it was flagged.
        </p>
        <h3>Similar AI-generated papers</h3>
        <p>
          These are reference essays produced by AI tools on the same topic. A high similarity
          percentage means the student’s essay shares a lot of phrasing or structure with that
          reference. It does not mean the student copied it.
        </p>
        <h3>A suggested review workflow</h3>
        <ol>
          <li>Upload the full batch and confirm any files that weren’t matched to a student.</li>
          <li>Sort by similarity and start with the highest scores.</li>
          <li>Read the flagged passages in context. Do they contain specific, personal or course-related detail?</li>
          <li>Leave yourself a private note, then mark the essay <em>Reviewed</em> or <em>Follow up</em>.</li>
          <li>For anything marked Follow up, talk with the student before drawing conclusions.</li>
        </ol>
      </Card>
      <p className="small muted">
        Note: in this mock MVP the detector is simulated. Scores are for demonstrating the review
        experience only.
      </p>
    </div>
  )
}
