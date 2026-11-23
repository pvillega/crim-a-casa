#!/bin/bash
# Fetch BFS PKS accused persons (px-x-1903020100_102) per canton in two shapes.
U="https://www.pxweb.bfs.admin.ch/api/v1/de/px-x-1903020100_102/px-x-1903020100_102.px"
for k in 8100 $(seq 1 26); do
  # A: all offences x residence group, sex/age totals
  cat > /tmp/qa.json <<J
{"query":[{"code":"Straftat","selection":{"filter":"all","values":["*"]}},{"code":"Kanton","selection":{"filter":"item","values":["$k"]}},{"code":"Aufenthaltsgruppe","selection":{"filter":"all","values":["*"]}},{"code":"Geschlecht","selection":{"filter":"item","values":["0"]}},{"code":"Altersklasse","selection":{"filter":"item","values":["Total"]}}],"response":{"format":"csv"}}
J
  curl -s -m 90 -X POST -H 'Content-Type: application/json' --data @/tmp/qa.json "$U" | iconv -f latin1 -t utf-8 | tr -d '\r' > /tmp/bfs2/a_$k.csv
  sleep 1
  # B: offence total x residence group x sex x age
  cat > /tmp/qb.json <<J
{"query":[{"code":"Straftat","selection":{"filter":"item","values":["311.00.T0"]}},{"code":"Kanton","selection":{"filter":"item","values":["$k"]}},{"code":"Aufenthaltsgruppe","selection":{"filter":"all","values":["*"]}},{"code":"Geschlecht","selection":{"filter":"all","values":["*"]}},{"code":"Altersklasse","selection":{"filter":"all","values":["*"]}}],"response":{"format":"csv"}}
J
  curl -s -m 90 -X POST -H 'Content-Type: application/json' --data @/tmp/qb.json "$U" | iconv -f latin1 -t utf-8 | tr -d '\r' > /tmp/bfs2/b_$k.csv
  echo "$k $(wc -l < /tmp/bfs2/a_$k.csv) $(wc -l < /tmp/bfs2/b_$k.csv)"
  sleep 1
done
