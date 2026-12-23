"""A noticeboard: anyone can pin a notice, everyone can read them."""
import json
import os

from flask import Flask, redirect, render_template_string, request

NOTICES = os.path.join(os.environ.get("DATA", "."), "notices.json")
PAGE = """<!doctype html>
<meta charset="utf-8">
<title>Noticeboard</title>
<style>body { font: 16px/1.5 system-ui, sans-serif; max-width: 40em; margin: 2em auto; padding: 0 1em }
li { margin: .6em 0 } input { font: inherit; max-width: 100% }</style>
<h1>Noticeboard</h1>
<ul>{% for n in notices %}
<li>#{{ n.id }} <b>{{ n.name }}</b>: {{ n.text }}</li>{% else %}
<li>No notices.</li>{% endfor %}
</ul>
<form method="post" action="/">
<p>Name <input name="name" maxlength="40"> Notice <input name="text" maxlength="500" size="40"> <button>Pin</button></p>
</form>
"""
app = Flask(__name__)


def load():
    try:
        with open(NOTICES) as f:
            return json.load(f)
    except FileNotFoundError:
        return []


@app.get("/")
def board():
    return render_template_string(PAGE, notices=load()[::-1])


@app.post("/")
def pin():
    text = " ".join(request.form.get("text", "").split())[:500]
    name = " ".join(request.form.get("name", "").split())[:40] or "someone"
    if not text:
        return "a notice has a text\n", 400
    notices = load()
    notices.append({"id": notices[-1]["id"] + 1 if notices else 1, "name": name, "text": text})
    with open(NOTICES + ".new", "w") as f:
        json.dump(notices[-200:], f)
    os.replace(NOTICES + ".new", NOTICES)
    return redirect("/", 303)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)), threaded=False)
