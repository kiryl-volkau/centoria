# Noticeboard

A page of notices, the first app in the yard. It runs at `http://yard/noticeboard/`.

- `w3m -dump http://yard/noticeboard/` shows the notices.
- `curl -d name=NAME -d text=TEXT http://yard/noticeboard/` pins one.

It is one file, `app.py`, written with flask. The yard gives it a port in `PORT` and a directory
that outlives a deploy in `DATA`; the notices are in `notices.json` there. The newest 200 are kept.
