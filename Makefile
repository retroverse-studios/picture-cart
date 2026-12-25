#   make           the page: site/index.html
#   make test      runs cartridges in an emulator, then tries the page in Chrome with no window
#   make share     the picture that links to the page show: site/share.png
#   make serve     look at the page at http://localhost:8602
#   make kernel    rebuilds the cartridge programs after a change to a src/*.asm file (needs dasm)
#
# You need Node and, for `npm ci`, the internet once.

all: site/index.html

node_modules: package.json package-lock.json
	npm ci
	touch node_modules

site/index.html: node_modules page/page.html page/earthrise.jpg page/album.png $(wildcard src/*.js src/*.mjs src/core/*.js)
	mkdir -p site
	node src/build.mjs

kernel:
	node tools/build-kernel.mjs

test: all
	sh tools/test.sh

share: all
	node tools/share.mjs

serve: all
	python3 -m http.server 8602 -d site

.PHONY: all kernel test share serve
