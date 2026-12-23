#!/bin/sh
set -eu
cd /home/ubuntu/peakgear
docker compose -f docker-compose.yml -f docker-compose.ec2.yml -f docker-compose.ec2-tls.yml exec -T nginx nginx -s reload
