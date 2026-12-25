# Phase 16.2 design system

The frontend uses Tailwind component classes in `frontend/src/styles/index.css` and React components in `frontend/src/components/ui`. Feature-specific layouts can override spacing with utilities.

| Element | How to use it |
| --- | --- |
| Palette | Define RGB channels once in the root theme. Tailwind exposes semantic colors such as `bg-bg-secondary`, `text-text-secondary` and `border-accent-primary/60`. Plain CSS can use `var(--accent-primary)`. |
| Typography | Manrope for headings and actions, Inter for body text. Use h1 for the page, h2 for sections and h3 for subsections. Hero titles have their own scale. |
| Cards | Use Card with an optional semantic element. Use `ui-panel` for 20px padding increasing to 24px at sm. Keep cards with edge-to-edge media unpadded and pad the content instead. |
| Actions | Button defaults to a non-submitting primary action. Set type explicitly for submit. Use secondary for alternatives, ghost for low emphasis and danger for destructive actions. Existing native buttons can pair `ui-button` with a variant such as `ui-primary`. |
| Icons | Use Lucide. Button places decorative icons beside text. IconButton requires an accessible label and provides a 44px target. |
| Fields | Input, PasswordInput and Select connect their labels and error messages to the control. Supply helperText on text and password fields. Custom controls can use `ui-label` and `ui-field` with explicit label associations. |
| Dialogs | Use controlled Modal with title, isOpen and onClose. The parent controls dismissal. Feature dialogs with custom save or cancel logic can use `ui-dialog` on a native dialog and supply their own width. |

```jsx
<Card as="section" className="ui-panel space-y-4">
  <h2>Shopping list</h2>
  <Input label="List name" name="name" />
  <Button type="submit" icon={Save}>Save list</Button>
</Card>
```

Run `npm run test:frontend` from the project root for behavior checks. Run `npm run audit:ui` to regenerate the local gallery at `frontend/ui-audit/index.html`. Inspect focus, disabled controls, long labels and dialog scrolling alongside the reported overflow and target sizes.
