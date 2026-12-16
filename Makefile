.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara941 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara941 demo

grafico:
	./bin/ara941 grafico assets/grafico.svg

serve:
	./bin/ara941 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara941 grafico /tmp/ara941-grafico-check.svg
	diff assets/grafico.svg /tmp/ara941-grafico-check.svg
	./bin/ara941 demo > /dev/null
	./bin/ara941 avaliar --arquivo exemplo/serie.json > /dev/null

clean:
	rm -rf node_modules dist
