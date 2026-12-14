# Switch

An on/off switch for a setting that applies at once: "Sare ezkutua da", "Egun osoa". Off is an empty track; on fills `mint` and moves the knob right.

- The consumer provides `id`, a `label` that says what is true when it is on, `checked` and `onChange`.
- It is a checkbox with `role="switch"`, so Space toggles it and screen readers say on or off.
- Use it for one yes/no setting. A choice between named options goes in `SegmentedControl`.
- Add a `hint` when people may not know whether to turn it on: "Aktibatu bakarrik zure sarea WiFi zerrendan agertzen ez bada."
