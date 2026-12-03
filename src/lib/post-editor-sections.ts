export const postEditorSections = [
  {
    label: 'Write',
    help: 'Give the post a title and write the article. You can also add a subtitle and short summary.',
  },
  {
    label: 'Media & files',
    help: 'Add a cover image or attach a download. You can continue without either.',
  },
  {
    label: 'Details',
    help: 'Check the byline and add a category or tags if they help readers find this post.',
  },
  {
    label: 'Search & sharing',
    help: 'Check the title, description, and image shown in search and when people share the post.',
  },
  {
    label: 'Review & publish',
    help: 'Check the post and its web address before publishing or scheduling it.',
  },
] as const

export const postEditorTabsClass = 'post-editor-sections'
