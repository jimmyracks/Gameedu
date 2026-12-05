export default function PageHeading({ eyebrow, title, description, children }) {
  return (
    <div className="teacher-page-heading">
      <div>
        <span className="teacher-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="teacher-heading-action">{children}</div>}
    </div>
  )
}
