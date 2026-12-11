# Changelog

## 0.2.0

Relaticle renamed custom fields to custom attributes. This release needs Relaticle 3.18 or later. On an older Relaticle, stay on 0.1.1.

- Create, Create or Update and Update send custom attribute values as `custom_attributes`. Relaticle refuses the old `custom_fields` key.
- Records come back with `custom_attributes` in place of `custom_fields`. Update expressions that read `$json.custom_fields`.
- Saved workflows keep their Custom Attributes (JSON) values.
