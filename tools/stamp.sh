#!/bin/sh
# Run before a release: stamps css and js links so browsers fetch new files together.
cd "$(dirname "$0")/.." && v=$(cat css/*.css js/*.js | sha256sum | cut -c1-8)
sed -i -E "s#((src|href)=\"(css|js)/[a-z]+\.(css|js))(\?v=[0-9a-f]+)?\"#\1?v=$v\"#g" index.html play/index.html
