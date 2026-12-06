# Dashboard Analysis

## SLI/SLO parameters for your Kubernetes observability project

For this Kubernetes Observability project, I have started with these four SLIs:

| Parameter | SLI measurement | Initial SLO |
|--------|--------|--------|
| Availability | Successful HTTP requests / total valid requests | ≥ 99.9% |
| Latency | 95th percentile response time | P95 ≤ 300 ms |
| Error rate | HTTP 5xx / total HTTP requests | ≤ 0.1% |
| Saturation | CPU and memory utilization | CPU ≤ 80%, memory ≤ 85% |

These are illustrative starting targets, not universal industry standards. Saturation is generally better treated as a resource-health objective rather than a user-facing availability SLO.

![monitoring kube api server](dash-apiserver.png)

