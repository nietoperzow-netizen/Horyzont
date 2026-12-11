# Notatka techniczna: parametr `x-vercel-protection-bypass` (rozwiązanie tymczasowe dla Preview)

> **Status:** Rozwiązanie **tymczasowe** wyłącznie na potrzeby testów na gałęziach podglądowych (**Preview**) w Vercel.

## O co chodzi?

Podczas testowania webhooka Traccara (`/api/traccar-webhook/[uniqueId]`) na środowisku **Preview** na Vercel, platforma włącza domyślną ochronę *Deployment Protection*. Aby serwer Traccar mógł dostarczać zapytania GET bez przekierowania na ekran logowania Vercel, do adresu webhooka dodawany jest parametr query:

```text
x-vercel-protection-bypass=<sekret_z_Vercel>
```

## Jak obsługuje go obecny parser?

W module parsera telemetrii (`lib/telemetry/traccarCache.ts`, funkcja `sanitizeTraccarParams`) parametr `x-vercel-protection-bypass` (oraz inne parametry `x-vercel-*`) jest jawnie **usuwany przed logowaniem i przed zapisem do magazynu**:

- dzięki temu sekret nie pojawia się w logach serwerowych,
- nie trafia do bazy Upstash Redis ani do odpowiedzi API odczytywanych przez przeglądarkę,
- nie zaburza parsowania parametrów pozycji z Traccara.

## Ograniczenie zakresu

- Mechanizm `x-vercel-protection-bypass` działa **wyłącznie** dla chronionych deploymentów podglądowych (**Preview**) w Vercel i **nie jest** mechanizmem autoryzacji aplikacji Horyzont.
- Na docelowym wdrożeniu produkcyjnym (publiczny domenowy URL bez Deployment Protection albo własny serwer standalone / Raspberry Pi w sieci lokalnej / VPN) parametr ten nie będzie już potrzebny w adresie `forward.url` w Traccarze.

## Kiedy i jak posprzątać po fazie testów?

1. Po przejściu z gałęzi preview na środowisko docelowe usuń `&x-vercel-protection-bypass=...` z konfiguracji `forward.url` w Traccarze.
2. Docelowo (gdy pojawi się własne uwierzytelnianie webhooków, np. dedykowany token nagłówkowy lub VPN/Tailscale na serwerze standalone) możesz bezpiecznie usunąć wyjątek dla `x-vercel-protection-bypass` z funkcji `sanitizeTraccarParams` w `lib/telemetry/traccarCache.ts`.
3. Nawet jeśli reguła filtrowania zostanie na dłużej w kodzie parsera, jest w pełni nieszkodliwa — działa wyłącznie jako filtr defensywny, gdyby jakieś stare urządzenie nadal wysyłało ten parametr.
