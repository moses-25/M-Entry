export function SkipLink() {
  return (
    <a
      href="#main-content"
      onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:h-10 focus:items-center focus:rounded-(--radius-md) focus:bg-(--color-brand-lime) focus:px-4 focus:font-semibold focus:text-(--color-text-inverse)"
    >
      Skip to main content
    </a>
  )
}
