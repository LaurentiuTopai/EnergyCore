package main

import(
	"fmt"
	"net/http/httputil"
	"net/url"
)

type ProxyService struct{
	AuthProxy 	*httputil.ReverseProxy
	UserProxy 	*httputil.ReverseProxy
	DeviceProxy 	*httputil.ReverseProxy
}

func createProxy(targetURL string) (*httputil.ReverseProxy, error) {
	urlParsed, err := url.Parse(targetURL)
	if err != nil {
		return nil, fmt.Errorf("URL invalid pentru proxy (%s): %w", targetURL, err)
	}
	proxy := httputil.NewSingleHostReverseProxy(urlParsed)
	return proxy, nil
}

func loadProxy(cfg *Config) (*ProxyService,error){
	authPrxy,err := createProxy(cfg.AuthServiceURL)
	if err != nil{
		return nil,err
	}

	userPrxy,err := createProxy(cfg.UserServiceURL)
	if err != nil{
		return nil,err
	}

	devicePrxy,err := createProxy(cfg.DeviceServiceURL)
	if err != nil{
		return nil,err
	}
	return &ProxyService{
		AuthProxy : 	authPrxy,
		UserProxy :	userPrxy,
		DeviceProxy:	devicePrxy,
	},nil

}
