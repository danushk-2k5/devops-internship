# Ecommerce Microservices

The backend of an e-commerce store, split into three microservices: customers, the product catalogue and orders. Each is an independent Express (JavaScript) service with one GET endpoint that returns sample data.

The services are built into Docker images, pushed to Amazon ECR by a Jenkins pipeline and run on an EC2 host behind an Nginx reverse proxy, which gives the store one API entry point.

| Service         | Responsibility           | Folder                     | Default port | Endpoint        |
| --------------- | ------------------------ | -------------------------- | ------------ | --------------- |
| User Service    | Store customers          | `services/user-service`    | 3001         | `GET /users`    |
| Product Service | Product catalogue        | `services/product-service` | 3002         | `GET /products` |
| Order Service   | Customer orders          | `services/order-service`   | 3003         | `GET /orders`   |

## Architecture

```
Commit / pull request -> GitHub --webhook--> Jenkins pipeline --push--> Amazon ECR (x3)
                                                                            |
                                                                          pull
                                                                            v
                       EC2 host (Ubuntu, Docker Compose, IAM instance role -> ECR)
                       +---------------------------------------------------+
                       |               Nginx reverse proxy :8080           |
                       |   user-service   product-service   order-service  |
                       +---------------------------------------------------+
```

## Structure

```
Jenkinsfile               CI/CD pipeline
docker-compose.yml        Runs the three services and Nginx
nginx/default.conf        Routes /api/<resource> to each service
services/
  <service-name>/
    Dockerfile
    package.json
    package-lock.json
    src/index.js
```

## Run with Docker Compose

Requires Docker with Docker Compose. Run from the repository root:

```bash
docker compose up -d --build --wait
```

Nginx is the only container published to the host (port 8080). It routes each common API path to a service:

| API path            | Forwarded to                    |
| ------------------- | ------------------------------- |
| `GET /api/users`    | `user-service:3001/users`       |
| `GET /api/products` | `product-service:3002/products` |
| `GET /api/orders`   | `order-service:3003/orders`     |

Any other path returns `404`.

```bash
curl http://localhost:8080/api/users
```

Compose reads these environment variables (or a `.env` file next to `docker-compose.yml`):

| Variable     | Default | Purpose                                                                 |
| ------------ | ------- | ----------------------------------------------------------------------- |
| `NGINX_PORT` | `8080`  | Host port Nginx is published on                                         |
| `IMAGE_TAG`  | `1.0.0` | Image version of the three services                                     |
| `REGISTRY`   | empty   | Image registry prefix, ending in `/`, e.g. `<account>.dkr.ecr.<region>.amazonaws.com/` |

Stop the stack:

```bash
docker compose down
```

## Run without Docker

Requires Node.js 20 or later. Run each service in its own terminal, starting from the repository root:

```bash
cd services/user-service
npm ci
npm start
```

Then call the endpoint:

```bash
curl http://localhost:3001/users
```

Set the `PORT` environment variable to change a service's port.

## CI/CD pipeline

The [Jenkinsfile](Jenkinsfile) runs on every push to GitHub (via webhook):

| Stage         | What it does                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Checkout      | Checks out the commit and sets the image tag to `<build number>-<short commit>`, e.g. `42-a1b2c3d` |
| Validate      | Checks `docker-compose.yml`, that each service has a Dockerfile and lockfile, and the JavaScript syntax |
| Build         | Builds one image per service                                                                   |
| Tag           | Tags each image with the ECR name, as `<tag>` and `latest`                                     |
| Test          | Starts the whole stack in an isolated Compose project and calls every `/api/*` path through Nginx |
| Push to ECR   | Logs in to ECR and pushes all images                                                           |
| Deploy to EC2 | Copies the Compose and Nginx files to the host, pulls the new images and restarts the stack    |
| Verify        | Calls every `/api/*` path on the EC2 host's public address                                     |

Push, Deploy and Verify run only for the deploy branch (`main` by default). Other branches and pull requests stop after Test.

### Pipeline variables

| Variable             | Default       | Description                                       |
| -------------------- | ------------- | ------------------------------------------------- |
| `AWS_REGION`         | `ap-south-1`  | Region of the ECR repositories                    |
| `AWS_ACCOUNT_ID`     | empty         | AWS account that owns the ECR repositories        |
| `EC2_HOST`           | empty         | Public IP or DNS name of the EC2 host             |
| `EC2_USER`           | `ubuntu`      | SSH user on the host                              |
| `SSH_CREDENTIALS_ID` | `ec2-ssh-key` | Jenkins credential holding the host's SSH key     |
| `APP_PORT`           | `8080`        | Port Nginx is published on                        |
| `DEPLOY_BRANCH`      | `main`        | Branch that is pushed and deployed                |

They are set in the `environment` block at the top of the [Jenkinsfile](Jenkinsfile). Fill in `AWS_ACCOUNT_ID` and `EC2_HOST` before the first deployment; the Validate stage stops the build if they are empty on the deploy branch.

### Jenkins setup

1. Install the plugins: Pipeline, Git, GitHub, SSH Agent.
2. Give the Jenkins agent Docker with the Compose plugin, AWS CLI v2, `curl` and `ssh`. Add the `jenkins` user to the `docker` group.
3. Give the agent AWS permission to push to ECR, preferably through an IAM instance role (`ecr:GetAuthorizationToken` plus push actions on the three repositories).
4. Add the EC2 private key as a credential of type **SSH Username with private key**, with ID `ec2-ssh-key`.
5. Create a Pipeline (or Multibranch Pipeline) job using **Pipeline script from SCM**, pointing at this repository and `Jenkinsfile`.
6. In GitHub, add a webhook to `http://<jenkins-host>:8080/github-webhook/` for push events.

### EC2 host requirements

- Ubuntu with Docker, the Docker Compose plugin and AWS CLI v2; the `ubuntu` user in the `docker` group.
- An IAM instance role allowing ECR pulls (`ecr:GetAuthorizationToken`, `ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer`). No AWS keys are stored on the host.
- Three ECR repositories named `user-service`, `product-service` and `order-service`.
- Security group: port 22 from the Jenkins host only, and the app port (8080) from wherever clients connect.

## Releases and rollback

Each deployment writes the release to `~/app/.env` on the host (`REGISTRY`, `IMAGE_TAG`, `NGINX_PORT`) and appends it to `~/app/releases.log`. Before switching, the previous `.env` is saved as `.env.previous`. If the new containers fail their health checks, the pipeline restores the previous release and marks the build as failed.

To roll back by hand to an earlier tag, on the host:

```bash
cd ~/app
sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=<earlier-tag>/' .env
aws ecr get-login-password --region <region> \
  | docker login --username AWS --password-stdin <account>.dkr.ecr.<region>.amazonaws.com
docker compose pull
docker compose up -d --no-build --wait
```

Earlier tags are listed in `releases.log` and in the ECR repositories.


----------------------------------------------------------------------------------------------------------------------------



# Revamp DevOps Internship Project

## Project Overview

This project implements an automated DevOps deployment pipeline for a containerized application using AWS, Docker, Jenkins, Terraform, Prometheus and Grafana.

The application consists of three backend services deployed using Docker Compose, with Nginx acting as a reverse proxy. Jenkins automates the build, testing, image publishing and deployment process. Prometheus and Grafana provide infrastructure monitoring and visualization.

## Architecture

```text
                 Developer
                     |
                     v
               GitHub Repository
                     |
                     v
                Jenkins CI/CD
                     |
          +----------+----------+
          |          |          |
        Build       Test      Push Image
                               to AWS ECR
                                  |
                                  v
                              AWS EC2
                                  |
                            Docker Compose
                                  |
                   +--------------+--------------+
                   |              |              |
                 Nginx       User Service   Product Service
                   |                           Order Service
                   |
              Application Access

Monitoring:
EC2 Host -> Node Exporter -> Prometheus -> Grafana
```

## Technology Stack

| Category | Technologies |
|---|---|
| Cloud Platform | AWS |
| Infrastructure as Code | Terraform |
| CI/CD | Jenkins |
| Version Control | Git, GitHub |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| Container Registry | AWS ECR |
| Reverse Proxy | Nginx |
| Monitoring | Prometheus |
| Metrics Exporter | Node Exporter |
| Visualization | Grafana |
| Server OS | Ubuntu 24.04 |

## Application Services

The application is divided into three backend services:

| Service | Container Port |
|---|---:|
| User Service | 3001 |
| Product Service | 3002 |
| Order Service | 3003 |

Nginx acts as the reverse proxy and exposes the application through port `8080`.

## AWS Infrastructure

Terraform is used to provision the AWS infrastructure.

Main components:
- AWS EC2 instance
- AWS Elastic Container Registry (ECR)
- EC2 security group
- IAM permissions for accessing ECR

The deployment uses the AWS Mumbai region (`ap-south-1`).

## CI/CD Pipeline

Jenkins automates the deployment workflow.

Pipeline stages:

1. **Build** – Builds Docker images for the application services.
2. **Tag** – Tags images for the container registry.
3. **Test** – Starts the application services and performs verification checks.
4. **Push to ECR** – Publishes Docker images to AWS ECR.
5. **Deploy to EC2** – Connects to the EC2 server and deploys the updated containers.
6. **Verify** – Checks the deployed application services.

The deployment script also preserves the previous environment configuration and includes rollback handling if deployment fails.

## Monitoring and Observability

Prometheus, Node Exporter and Grafana are integrated into the deployment.

### Node Exporter
Collects host-level metrics such as:
- CPU utilization
- Memory utilization
- Disk usage
- Network traffic
- System information

### Prometheus
- Scrapes Node Exporter metrics.
- Monitors its own Prometheus metrics endpoint.
- Uses a 15-second scrape interval.

### Grafana
- Connects to Prometheus as its data source.
- Uses the Node Exporter Full dashboard (Dashboard ID: `1860`).
- Displays CPU, memory, disk and network metrics.

Prometheus and Grafana are bound to EC2 localhost interfaces and can be accessed remotely through SSH port forwarding.

## Accessing Monitoring Dashboards

Create SSH tunnels from your local Windows PowerShell terminal.

**Grafana:**

```powershell
ssh -i "PATH_TO_KEY.pem" -L 3001:127.0.0.1:3000 ubuntu@EC2_PUBLIC_IP
```

Open:

`http://localhost:3001`

**Prometheus:**

```powershell
ssh -i "PATH_TO_KEY.pem" -L 9091:127.0.0.1:9090 ubuntu@EC2_PUBLIC_IP
```

Open:

`http://localhost:9091/targets`

Both SSH tunnel sessions must remain open while accessing their respective dashboards.

## Running the Project

Clone the repository:

```bash
git clone https://github.com/danushk-2k5/devops-internship.git
cd devops-internship
```

Validate the Docker Compose configuration:

```bash
docker compose config --quiet
```

Start the application and monitoring services:

```bash
docker compose up -d
```

Check running containers:

```bash
docker ps
```

Stop the services:

```bash
docker compose down
```

## Verification and Testing

The deployment was verified using:

- Jenkins Build #8 showing SUCCESS.
- Seven running Docker containers on EC2.
- Application service health checks.
- Prometheus targets showing UP.
- Grafana dashboard displaying server metrics.

## Project Evidence

The following screenshots are preserved as project evidence:

1. Jenkins pipeline successful build.
2. EC2 Docker containers.
3. Grafana monitoring dashboard.
4. Prometheus target health showing both targets UP.

## GitHub Repository

[Revamp DevOps Internship Project](https://github.com/danushk-2k5/devops-internship)

## Conclusion

This project demonstrates an end-to-end DevOps workflow involving infrastructure provisioning, automated CI/CD, containerized application deployment, AWS ECR integration and server monitoring.

It provides practical experience with cloud infrastructure, automation, deployment verification and monitoring using industry-relevant DevOps tools.
