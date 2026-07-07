# HCode ArkUI State Knowledge

## Decorator Ownership

- Local mutable value: `@State`.
- Parent-provided read-only input: `@Prop`.
- Intentional two-way scalar binding: `@Link`.
- Intentional object binding: `@ObjectLink`.
- Shared page/app state: existing store or ViewModel.

## Review Heuristics

- Every mutable value needs one owner.
- Child updates should usually be callbacks/events.
- List/swiper item state must have stable identity.
- Async callbacks need lifecycle awareness.
