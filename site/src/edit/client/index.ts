/**
 * Edit mode's browser code. The edit integration adds this to every page in edit mode only, so
 * none of it is part of the public site's build. The login page has no edit bar, so it stops there.
 */
if (document.querySelector('[data-edit-bar]')) {
  import('./editor');
  import('./richtext');
  import('./lists');
  import('./photos');
  import('./projects');
}
