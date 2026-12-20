# Changelog

## 0.2.1

- Create and Create or Update take an optional Idempotency Key. The node sends it as the `Idempotency-Key` header, so a retried request returns the first response and creates no duplicate. Relaticle 3.19 or later honours it. Older versions ignore the header.

## 0.2.0

Relaticle renamed custom fields to custom attributes. This release needs Relaticle 3.18 or later. On an older Relaticle, stay on 0.1.1.

- Create, Create or Update and Update send custom attribute values as `custom_attributes`. Relaticle refuses the old `custom_fields` key.
- Records come back with `custom_attributes` in place of `custom_fields`. Update expressions that read `$json.custom_fields`.
- Saved workflows keep their Custom Attributes (JSON) values.
