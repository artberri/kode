# Checkbox

A box to tick for one statement a person agrees to, posted with its form: "Erabilera-baldintzak onartzen ditut, eta pribatutasun-politika irakurri dut." Unticked it is an empty `ink` square with `radius-xs`; ticked it fills `mint` with an `ink` check, as the check circles beside the sign-up page's points do.

- The consumer provides `id`, `checked`, `onChange` and the label as `children`, in the first person. A form posts it under `name` as "on" when ticked, and nothing when not.
- The label may hold links, bold and underlined like any text link; clicking one opens it without ticking the box.
- Mark a box the form can't be sent without as `required`, and say why under it with `error` when it comes back unticked: the box turns `danger` and the message is announced.
- It keeps its tick when its form resets, as React resets a form once its action resolves.
- Use it for something a person states or agrees to before sending a form. A setting that applies at once is a `Switch`.
